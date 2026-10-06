import { useQueryClient } from "@tanstack/react-query";
import { isRun } from "@/live/event-guards";
import { useLiveEvent } from "@/live/use-live-event";
import { composerWorkspaceQuery } from "./composer-queries";
import { composerActions } from "./composer-store";
import type { ContextUsage } from "./composer-types";

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null;
const numberField = (record: Record<string, unknown>, field: string) => (typeof record[field] === "number" ? record[field] : undefined);

const usageOf = (value: unknown): Partial<ContextUsage> | null => {
  if (!isRecord(value)) return null;
  const usage: Partial<ContextUsage> = {};
  for (const field of ["input", "output", "cacheRead", "cacheWrite", "contextWindow", "costUsd"] as const) {
    const fieldValue = numberField(value, field);
    if (fieldValue !== undefined) usage[field] = fieldValue;
  }
  if (typeof value.model === "string") usage.model = value.model;
  return usage;
};

const pendingOf = (value: unknown) => {
  if (!isRecord(value) || !isRecord(value.pending)) return null;
  return Object.fromEntries(Object.entries(value.pending).filter((entry): entry is [string, number] => typeof entry[1] === "number"));
};

interface RunEndedListener {
  (runKey: string, isError: boolean): void;
}

// The composer's share of the live stream: context usage, Agentation's pending count, queues following a new session id.
export const useComposerLiveEvents = (workspaceId: string, onRunEnded: RunEndedListener) => {
  const queryClient = useQueryClient();

  useLiveEvent("usage", (event) => {
    const usage = usageOf(event.usage);
    const key = typeof event.sessionId === "string" ? event.sessionId : typeof event.runId === "string" ? `run:${event.runId}` : null;
    if (usage && key) composerActions().receiveUsage(key, usage);
  });
  useLiveEvent("agentation", (event) => {
    const pending = pendingOf(event);
    if (pending) composerActions().setAgentationPending(pending);
  });
  useLiveEvent("hello", (event) => {
    const pending = pendingOf(event.agentation);
    if (pending) composerActions().setAgentationPending(pending);
  });
  useLiveEvent("run", (event) => {
    const run = event.run;
    if (!isRun(run)) return;
    const runKey = run.sessionId ?? `run:${run.runId}`;
    if (run.sessionId) {
      composerActions().moveQueue(`run:${run.runId}`, run.sessionId);
      const { usageByKey, receiveUsage } = composerActions();
      const earlyUsage = usageByKey[`run:${run.runId}`];
      if (earlyUsage && !usageByKey[run.sessionId]) receiveUsage(run.sessionId, earlyUsage);
    }
    if (run.state === "working" || run.state === "approval") return;
    if (run.workspaceId === workspaceId) void queryClient.invalidateQueries({ queryKey: composerWorkspaceQuery(workspaceId).queryKey });
    onRunEnded(runKey, run.state === "error");
  });
};
