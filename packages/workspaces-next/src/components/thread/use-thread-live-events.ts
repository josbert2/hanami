import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { sessionsQuery } from "@/api/queries";
import { backgroundToolIds } from "@/live/background-store";
import { isBackgroundTask, isRun, listOf } from "@/live/event-guards";
import { useRunsStore } from "@/live/runs-store";
import { useLiveEvent } from "@/live/use-live-event";
import { isClockDone } from "./stream/animate-streaming";
import { streamAppearance } from "./stream/stream-appearance";
import { finishingClocks, forgetRunStream, shownItemIds, streamClocks } from "./stream/stream-registry";
import { SECOND_MS, THINKING_TRAIL_CHARS } from "./thread-constants";
import { incomingItemsOf, isCheckpoint, textOf } from "./thread-guards";
import { useThreadStore } from "./thread-store";

const LIVE_STATES = new Set(["working", "approval"]);
const pendingDeltas = new Map<string, string>();
const pendingThinking = new Map<string, string>();
let deltaFrame = 0;

// Text and reasoning chunks land in the store at most once per frame: the server sends one event per token.
const flushDeltas = () => {
  deltaFrame = 0;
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
const scheduleFlush = () => {
  if (!deltaFrame) deltaFrame = requestAnimationFrame(flushDeltas);
};

const keyOf = (sessionId: unknown, runId: string) => (typeof sessionId === "string" && sessionId ? sessionId : `run:${runId}`);

const finishRunText = (runId: string) => {
  pendingDeltas.delete(runId);
  pendingThinking.delete(runId);
  useThreadStore.getState().clearRunText(runId, "both");
  forgetRunStream(runId);
};

// The thread's share of the live stream: text chunks (drawn once per frame), reasoning, tools, results and checkpoints.
export const useThreadLiveEvents = () => {
  const queryClient = useQueryClient();
  useEffect(
    () => () => {
      cancelAnimationFrame(deltaFrame);
      deltaFrame = 0;
    },
    [],
  );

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
    useThreadStore.getState().updateToolInput(keyOf(event.sessionId, runId), toolId, { chars: Number(event.chars) || 0, preview: textOf(event.preview) });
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
    const costUsd = Number(event.costUsd) || 0;
    const isError = Boolean(event.isError);
    const seconds = durationMs ? `${(durationMs / SECOND_MS).toFixed(1)} s` : "";
    const cost = costUsd ? ` · US$${costUsd.toFixed(3)}` : "";
    useThreadStore.getState().appendItems(keyOf(event.sessionId, runId), [
      { kind: "note", id: `result-${runId}`, isError, text: isError ? `Se detuvo: ${textOf(event.text) || "error"}` : `Listo en ${seconds}${cost}` },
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
