import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { sessionsQuery } from "@/api/queries";
import { backgroundToolIds } from "@/live/background-store";
import { isBackgroundTask, isRun, listOf } from "@/live/event-guards";
import { useRunsStore } from "@/live/runs-store";
import { createFrameBatcher } from "@/live/frame-batcher";
import { onBeforeLiveEvent } from "@/live/live-events";
import { useLiveEvent } from "@/live/use-live-event";
import { isClockDone } from "./stream/animate-streaming";
import { streamAppearance } from "./stream/stream-appearance";
import { finishingClocks, forgetRunStream, shownItemIds, streamClocks } from "./stream/stream-registry";
import { SECOND_MS, STREAM_FLUSH_MIN_MS, THINKING_TRAIL_CHARS } from "./thread-constants";
import { incomingItemsOf, isCheckpoint, textOf } from "./thread-guards";
import { useThreadStore } from "./thread-store";
import type { UsageLimit } from "./thread-types";
import type { LiveEvent } from "@/api/types";
import { autoChoiceLabel } from "./utils/auto-choice-label";

const LIVE_STATES = new Set(["working", "approval"]);
const pendingDeltas = new Map<string, string>();
const pendingThinking = new Map<string, string>();
// tool-input only replaces the provisional row's counter and preview, so only its latest value per tool matters.
const pendingToolInput = new Map<string, { key: string; toolId: string; writing: { chars: number; preview: string } }>();
// The events held here; every other live event lands the held ones first (onBeforeLiveEvent), so order is kept.
const BATCHED_TYPES = new Set(["delta", "thinking", "tool-input"]);
// Text, reasoning and tool-input chunks land in the store at most once per STREAM_FLUSH_MIN_MS (~30 per second), on an
// animation frame: the server sends one event per token, and each landing redraws the live answer.
const landHeld = () => {
  if (pendingToolInput.size) {
    const inputs = [...pendingToolInput.values()];
    pendingToolInput.clear();
    const store = useThreadStore.getState();
    for (const { key, toolId, writing } of inputs) store.updateToolInput(key, toolId, writing);
  }
  if (pendingThinking.size) {
    const thinking = [...pendingThinking];
    pendingThinking.clear();
    const store = useThreadStore.getState();
    for (const [runId, text] of thinking) store.appendThinking(runId, text, THINKING_TRAIL_CHARS);
  }
  if (!pendingDeltas.size) return;
  const deltas = Object.fromEntries(pendingDeltas);
  pendingDeltas.clear();
  useThreadStore.getState().appendStreaming(deltas);
};
const batcher = createFrameBatcher(landHeld, STREAM_FLUSH_MIN_MS);
const scheduleFlush = batcher.schedule;
const hasPending = () => pendingDeltas.size > 0 || pendingThinking.size > 0 || pendingToolInput.size > 0;

const keyOf = (sessionId: unknown, runId: string) => (typeof sessionId === "string" && sessionId ? sessionId : `run:${runId}`);

const finishRunText = (runId: string) => {
  pendingDeltas.delete(runId);
  pendingThinking.delete(runId);
  useThreadStore.getState().clearRunText(runId, "both");
  forgetRunStream(runId);
};

// The thread's share of the live stream: text chunks (drawn at most ~30 times a second), reasoning, tools, results and checkpoints.
const usageLimitOf = (event: LiveEvent): UsageLimit | null => {
  const limit = event.limit as { resetsAt?: unknown; window?: unknown } | null | undefined;
  const sessionId = textOf(event.sessionId);
  const workspaceId = textOf(event.workspaceId);
  if (!limit || !sessionId || !workspaceId) return null;
  return { resetsAt: typeof limit.resetsAt === "number" ? limit.resetsAt : null, window: typeof limit.window === "string" ? limit.window : null, workspaceId, sessionId };
};

export const useThreadLiveEvents = () => {
  const queryClient = useQueryClient();
  useEffect(() => {
    // Permissions, questions, tools and the end of the turn are not held back: what was held lands right before them.
    const stopFlushing = onBeforeLiveEvent((event) => {
      if (!BATCHED_TYPES.has(event.type) && hasPending()) batcher.flushNow();
    });
    return () => {
      stopFlushing();
      batcher.cancel();
    };
  }, []);

  // A "hello" after the first one is a reconnect the server couldn't replay (it restarted, or more happened than it
  // keeps): every loaded session may lack its last messages, so each is read again when it's opened (thread-main).
  useLiveEvent("hello", () => useThreadStore.getState().markLoadedStale());
  useLiveEvent("delta", (event) => {
    const runId = textOf(event.runId);
    if (!runId) return;
    pendingDeltas.set(runId, (pendingDeltas.get(runId) ?? "") + textOf(event.text));
    scheduleFlush();
  });
  useLiveEvent("thinking", (event) => {
    const runId = textOf(event.runId);
    if (!runId) return;
    pendingThinking.set(runId, ((pendingThinking.get(runId) ?? "") + textOf(event.text)).slice(-THINKING_TRAIL_CHARS));
    scheduleFlush();
  });
  useLiveEvent("progress", (event) => {
    const runId = textOf(event.runId);
    if (!runId) return;
    useThreadStore.getState().setProgress(runId, { tokens: Number(event.tokens) || 0, thoughtMs: Number(event.thoughtMs) || 0, thinking: event.thinking === true, at: Date.now() });
  });
  useLiveEvent("tool-start", (event) => {
    const runId = textOf(event.runId);
    const toolId = textOf(event.id);
    if (!runId || !toolId) return;
    pendingThinking.delete(runId);
    const store = useThreadStore.getState();
    store.clearRunText(runId, "thinking");
    store.appendItems(keyOf(event.sessionId, runId), [{ kind: "tool", id: toolId, name: textOf(event.name), summary: "", input: {}, status: "running", pending: true }]);
  });
  useLiveEvent("tool-input", (event) => {
    const runId = textOf(event.runId);
    const toolId = textOf(event.id);
    if (!runId || !toolId) return;
    const key = keyOf(event.sessionId, runId);
    pendingToolInput.set(`${key}\u0000${toolId}`, { key, toolId, writing: { chars: Number(event.chars) || 0, preview: textOf(event.preview) } });
    scheduleFlush();
  });
  useLiveEvent("checkpoint", (event) => {
    if (isCheckpoint(event.checkpoint)) useThreadStore.getState().addCheckpoint(event.checkpoint);
  });
  useLiveEvent("items", (event) => {
    const runId = textOf(event.runId);
    const items = incomingItemsOf(event.items);
    const finalText = items.filter((item) => item.kind === "text" && "role" in item && item.role === "assistant").at(-1);
    if (finalText && runId) {
      // The streamed words carry over to the final text (no entrance animation on top); the next block starts a fresh clock.
      const clock = streamClocks.get(runId);
      if (clock && !isClockDone(clock, streamAppearance())) {
        finishingClocks.set(finalText.id, clock);
        shownItemIds.add(finalText.id);
      }
      pendingDeltas.delete(runId);
      useThreadStore.getState().clearRunText(runId, "streaming");
      forgetRunStream(runId);
    }
    useThreadStore.getState().appendItems(keyOf(event.sessionId, runId), items);
  });
  useLiveEvent("result", (event) => {
    const runId = textOf(event.runId);
    const durationMs = Number(event.durationMs) || 0;
    // runCostUsd is this run alone; costUsd is the whole session so far, so it only shows when nothing else is known.
    const runCostUsd = typeof event.runCostUsd === "number" ? event.runCostUsd : null;
    const isError = Boolean(event.isError);
    const seconds = durationMs ? `${(durationMs / SECOND_MS).toFixed(1)} s` : "";
    const autoChoice = autoChoiceLabel({ model: event.model, mode: event.mode, autoModel: event.autoModel, autoEffort: event.autoEffort, autoMode: event.autoMode });
    const cost = runCostUsd ? ` · US$${runCostUsd.toFixed(3)}` : "";
    const limit = usageLimitOf(event);
    useThreadStore.getState().appendItems(keyOf(event.sessionId, runId), [
      {
        kind: "note",
        id: `result-${runId}`,
        isError,
        text: isError ? `Se detuvo: ${textOf(event.text) || "error"}` : `Listo en ${seconds}${autoChoice ? ` · ${autoChoice}` : ""}${cost}`,
        ...(limit ? { limit } : {}),
      },
    ]);
  });
  // An agent that finished in the background stops spinning (its run ended long ago).
  useLiveEvent("background", (event) => {
    const sessionId = event.sessionId;
    if (typeof sessionId !== "string" || Object.values(useRunsStore.getState().runs).some((run) => run.sessionId === sessionId && LIVE_STATES.has(run.state))) return;
    const stillWorking = new Set(listOf(event.tasks, isBackgroundTask).flatMap((task) => (task.toolUseId ? [task.toolUseId] : [])));
    useThreadStore.getState().settleRunningTools(sessionId, stillWorking);
  });
  useLiveEvent("run", (event) => {
    const run = event.run;
    if (!isRun(run)) return;
    if (run.sessionId) useThreadStore.getState().moveRunItems(run.runId, run.sessionId);
    if (LIVE_STATES.has(run.state)) return;
    finishRunText(run.runId);
    useThreadStore.getState().settleRunningTools(keyOf(run.sessionId, run.runId), backgroundToolIds(run.sessionId));
    void queryClient.invalidateQueries({ queryKey: sessionsQuery(run.workspaceId).queryKey });
  });
};
