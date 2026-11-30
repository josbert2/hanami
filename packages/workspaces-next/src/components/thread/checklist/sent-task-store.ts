import { useEffect } from "react";
import { create } from "zustand";
import { busySendOf, composerActions } from "@/components/composer/composer-store";
import { useRunsStore } from "@/live/runs-store";
import { useChecklistStore } from "./checklist-store";

/** A plan task you sent to Claude with its own button: it shows as in progress until the turn that does it ends. */
interface SentTask {
  sessionId: string;
  listId: string;
  key: string;
  text: string;
  sentAt: number;
  /** Sent while Claude was working in "Corregir rumbo": it joins the turn already running instead of starting one. */
  isSteer: boolean;
}

interface SentTaskState {
  tasks: Record<string, SentTask>;
  send: (task: Omit<SentTask, "sentAt" | "isSteer">, prompt: string) => void;
  remove: (id: string) => void;
}

const idOf = (sessionId: string, listId: string, key: string) => `${sessionId}:${listId}:${key}`;
// The run's clock and this one are the same machine's, but its start is stamped a moment after the send.
const START_SLACK_MS = 2000;

export const useSentTaskStore = create<SentTaskState>((set) => ({
  tasks: {},
  send: (task, prompt) => {
    const sentAt = Date.now();
    set((state) => ({ tasks: { ...state.tasks, [idOf(task.sessionId, task.listId, task.key)]: { ...task, sentAt, isSteer: busySendOf(composerActions(), task.sessionId) === "steer" } } }));
    composerActions().requestTaskSend([prompt]);
  },
  remove: (id) =>
    set((state) => {
      const { [id]: _removed, ...tasks } = state.tasks;
      return { tasks };
    }),
}));

export const useIsTaskSent = (sessionId: string | null, listId: string, key: string) => useSentTaskStore((state) => Boolean(sessionId && state.tasks[idOf(sessionId, listId, key)]));

// Watches the runs that end: the first one of the task's session that started after it was sent (or the running one
// it steered) settles it. Finished marks it done (as already known to Claude); stopped or failed just drops the
// «Procesando».
export const SentTasksWatcher = () => {
  const finishedRuns = useRunsStore((state) => state.finishedRuns);
  const tasks = useSentTaskStore((state) => state.tasks);
  useEffect(() => {
    for (const [id, task] of Object.entries(tasks)) {
      const run = Object.values(finishedRuns).find(
        (candidate) => candidate.sessionId === task.sessionId && (candidate.endedAt ?? 0) >= task.sentAt && (task.isSteer || (candidate.startedAt ?? 0) >= task.sentAt - START_SLACK_MS),
      );
      if (!run) continue;
      if (run.state === "finished") useChecklistStore.getState().resolve(task.sessionId, task.listId, task.key, task.text);
      useSentTaskStore.getState().remove(id);
    }
  }, [finishedRuns, tasks]);
  return null;
};
