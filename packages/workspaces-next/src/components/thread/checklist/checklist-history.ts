import { create } from "zustand";
import { readRaw, writeRaw } from "@/live/profile-scope";
import type { ChecklistStatus, PhaseMeta } from "./checklist-parse";
import type { PhaseState, SessionChecklists } from "./checklist-model";

/** A list as it last read, kept in its workspace's history after the session moves on to another one. */
export interface ArchivedList {
  /** `${sessionId}:${listId}`. */
  id: string;
  sessionId: string;
  sessionTitle: string;
  title: string;
  /** Your own name for it (Renombrar); the title Claude gave stays underneath. */
  name?: string;
  isPhased: boolean;
  phases: { title: string | null; state?: PhaseState; meta?: PhaseMeta; items: { text: string; status: ChecklistStatus; depth?: number }[] }[];
  done: number;
  total: number;
  createdAt: number;
  updatedAt: number;
  /** When it reached N/N; null while something is left. */
  completedAt: number | null;
}

// One prefs key per workspace: lens-ws-* keys go to prefs.json and travel to your other PCs (one record per list, so
// two PCs adding lists don't step on each other).
const keyOf = (workspaceId: string) => `lens-ws-listas-${workspaceId}`;
const STORABLE_ID = /^[\w-]+$/;
const MAX_LISTS = 300;

const parse = (raw: string | null): ArchivedList[] => {
  if (!raw) return [];
  try {
    const value: unknown = JSON.parse(raw);
    return Array.isArray(value) ? value.filter((list): list is ArchivedList => Boolean(list && typeof list === "object" && typeof list.id === "string")) : [];
  } catch {
    return [];
  }
};

export const readListHistory = (workspaceId: string | null): ArchivedList[] => (workspaceId && STORABLE_ID.test(workspaceId) ? parse(readRaw(keyOf(workspaceId))) : []);

export const useListHistoryStore = create<{ version: number }>(() => ({ version: 0 }));

const save = (workspaceId: string, lists: ArchivedList[]) => {
  const text = JSON.stringify(lists.sort((first, second) => second.updatedAt - first.updatedAt).slice(0, MAX_LISTS));
  writeRaw(keyOf(workspaceId), text);
  void fetch("/api/prefs", { method: "PUT", keepalive: true, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ [keyOf(workspaceId)]: text }) }).catch(() => {});
  useListHistoryStore.setState((state) => ({ version: state.version + 1 }));
};

const sameContent = (first: ArchivedList, second: ArchivedList) =>
  first.title === second.title && first.done === second.done && first.total === second.total && first.sessionTitle === second.sessionTitle && JSON.stringify(first.phases) === JSON.stringify(second.phases);

// Every list the session shows goes into its workspace's history, and stays there when the session starts another.
export const archiveSessionLists = (workspaceId: string, sessionId: string, sessionTitle: string, checklists: SessionChecklists) => {
  if (!STORABLE_ID.test(workspaceId)) return;
  const lists = Object.values(checklists.lists).filter((list) => list.total > 0);
  if (!lists.length) return;
  const history = readListHistory(workspaceId);
  let isChanged = false;
  const now = Date.now();
  for (const list of lists) {
    const id = `${sessionId}:${list.id}`;
    const previous = history.find((entry) => entry.id === id);
    const isComplete = list.done === list.total;
    const next: ArchivedList = {
      id,
      sessionId,
      sessionTitle: sessionTitle || previous?.sessionTitle || "",
      title: list.title,
      ...(previous?.name ? { name: previous.name } : {}),
      isPhased: list.isPhased,
      phases: list.phases.map((phase) => ({ title: phase.title, ...(list.isPhased ? { state: phase.state } : {}), ...(Object.keys(phase.meta).length ? { meta: phase.meta } : {}), items: phase.items.map((item) => ({ text: item.text, status: item.status, ...(item.depth ? { depth: item.depth } : {}) })) })),
      done: list.done,
      total: list.total,
      createdAt: previous?.createdAt ?? (list.updatedAt || now),
      updatedAt: now,
      completedAt: isComplete ? (previous?.completedAt ?? (previous ? now : list.updatedAt || now)) : null,
    };
    if (previous && sameContent(previous, next) && previous.completedAt === next.completedAt) continue;
    if (previous) history.splice(history.indexOf(previous), 1, next);
    else history.push(next);
    isChanged = true;
  }
  if (isChanged) save(workspaceId, history);
};

export const renameArchivedList = (workspaceId: string, id: string, name: string) =>
  save(
    workspaceId,
    readListHistory(workspaceId).map((list) => {
      if (list.id !== id) return list;
      const { name: _previous, ...rest } = list;
      return name.trim() && name.trim() !== list.title ? { ...rest, name: name.trim() } : rest;
    }),
  );

export const listNameOf = (list: ArchivedList) => list.name || list.title;
/** The list's id inside its session (what the plan panel and the checklist store use). */
export const sessionListIdOf = (list: ArchivedList) => list.id.slice(list.sessionId.length + 1);

export const forgetArchivedList = (workspaceId: string, id: string) => save(workspaceId, readListHistory(workspaceId).filter((list) => list.id !== id));

export const useListHistory = (workspaceId: string | null) => {
  useListHistoryStore((state) => state.version);
  return readListHistory(workspaceId);
};
