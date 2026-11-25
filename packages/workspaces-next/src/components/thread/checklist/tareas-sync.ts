import { useEffect, useRef, useState } from "react";
import { create } from "zustand";
import { apiRequest } from "@/api/client";
import type { ChecklistView } from "./checklist-model";
import { checklistDocOf, useChecklistDoc, useChecklistStore } from "./checklist-store";

// A list kept in sync with Tareas: a task in the workspace's project with a subtask per step. What you mark here goes
// there; what gets marked there comes back as your mark (Claude hears it with your next message).

interface TareasChecklistResult {
  task: { id: string; name: string; project: string; url: string };
  items: { key: string; done: boolean }[];
}

export type TareasSyncState = { status: "idle" | "syncing" | "ok" } | { status: "error"; error: string };

// Tareas has no push to Workspaces for this: marks made there show up within this.
const POLL_MS = 30_000;
const DEBOUNCE_MS = 700;

const itemsOf = (list: ChecklistView) => list.phases.flatMap((phase) => phase.items);

const useSyncStates = create<{ states: Record<string, TareasSyncState> }>(() => ({ states: {} }));
const setSyncState = (id: string, state: TareasSyncState) => useSyncStates.setState((current) => ({ states: { ...current.states, [id]: state } }));

const syncOnce = async (list: ChecklistView, sessionId: string, workspaceId: string) => {
  const id = `${sessionId}:${list.id}`;
  setSyncState(id, { status: "syncing" });
  try {
    const items = itemsOf(list);
    const result = await apiRequest<TareasChecklistResult>("/tareas/checklist", {
      method: "POST",
      body: {
        workspaceId,
        key: id,
        title: list.title,
        url: `${location.origin}/w/${workspaceId}/s/${sessionId}`,
        items: items.map((item) => ({ key: item.key, text: item.text, done: item.status === "done", running: item.status === "running" })),
      },
    });
    const { toggle, setTareas } = useChecklistStore.getState();
    const known = checklistDocOf(sessionId).tareas[list.id];
    if (known?.url !== result.task.url || known.project !== result.task.project) setTareas(sessionId, list.id, { url: result.task.url, project: result.task.project });
    for (const remote of result.items) {
      const item = items.find((candidate) => candidate.key === remote.key);
      if (item && remote.done !== (item.status === "done")) toggle(sessionId, list.id, item.key, item.text, remote.done, item.claudeStatus === "done");
    }
    setSyncState(id, { status: "ok" });
  } catch (error) {
    setSyncState(id, { status: "error", error: error instanceof Error ? error.message : "No se pudo sincronizar con Tareas" });
  }
};

/** Starts keeping the list in sync (the first sync creates the task in Tareas). */
export const linkToTareas = (list: ChecklistView, sessionId: string, workspaceId: string) => {
  useChecklistStore.getState().setTareas(sessionId, list.id, { url: null, project: null });
  void syncOnce(list, sessionId, workspaceId);
};

/** Syncs the list while it's linked: when its marks change and every half minute. */
export const useTareasSync = (list: ChecklistView | undefined, sessionId: string | null, workspaceId: string | null) => {
  const doc = useChecklistDoc(sessionId);
  const link = list ? doc.tareas[list.id] : undefined;
  const state = useSyncStates((current) => (list && sessionId ? current.states[`${sessionId}:${list.id}`] : undefined)) ?? { status: "idle" };
  const latest = useRef(list);
  latest.current = list;
  const signature = list ? itemsOf(list).map((item) => `${item.key}=${item.status}`).join("|") : "";
  const isLinked = Boolean(link);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (!isLinked || !sessionId || !workspaceId) return;
    const timer = setTimeout(() => latest.current && void syncOnce(latest.current, sessionId, workspaceId), DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [isLinked, sessionId, workspaceId, signature, tick]);
  useEffect(() => {
    if (!isLinked) return;
    const interval = setInterval(() => document.visibilityState === "visible" && setTick((value) => value + 1), POLL_MS);
    return () => clearInterval(interval);
  }, [isLinked]);
  return { link, state };
};
