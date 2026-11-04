import type { ThreadItem } from "../thread-types";
import { buildTaskList } from "../utils/task-list";
import { TASK_TOOLS } from "../utils/tool-status";
import { type ChecklistStatus, isSameItem, normalizeItemText, type ParsedChecklistBlock, type ParsedChecklistItem, type PhaseMeta, scanChecklists } from "./checklist-parse";
import type { ChecklistDoc } from "./checklist-store";

export interface ChecklistItemView {
  key: string;
  text: string;
  status: ChecklistStatus;
  /** Claude's own state for it (the answer, a later update or TodoWrite), before your mark. */
  claudeStatus: ChecklistStatus;
  by: "claude" | "user";
  /** You marked it and Claude hasn't heard yet. */
  isUnsent: boolean;
  depth: number;
  notes?: string[];
  files?: string[];
}

export type PhaseState = "pending" | "running" | "blocked" | "done";

export interface ChecklistPhaseView {
  title: string | null;
  description: string | null;
  meta: PhaseMeta;
  items: ChecklistItemView[];
  done: number;
  total: number;
  state: PhaseState;
  /** When its first task started or got done, and when its last one did (for "tomó 2 h"). */
  startedAt: number | null;
  finishedAt: number | null;
}

export interface ChecklistView {
  id: string;
  kind: "markdown" | "todo";
  messageId: string | null;
  title: string;
  isPhased: boolean;
  phases: ChecklistPhaseView[];
  done: number;
  total: number;
  unsent: number;
  updatedAt: number;
}

export interface ChecklistChange {
  text: string;
  status: ChecklistStatus;
}

/** What each checklist block of an answer shows: a list (its own or the one it repeats) or an update of an earlier one. */
export type ChecklistBlockRole = { role: "list"; listId: string } | { role: "update"; listId: string; changes: ChecklistChange[] };

export interface SessionChecklists {
  lists: Record<string, ChecklistView>;
  blocksByMessage: Record<string, ChecklistBlockRole[]>;
  activeId: string | null;
}

interface StatusEvent {
  status: ChecklistStatus;
  at: number;
}

interface DraftItem {
  key: string;
  text: string;
  normalized: string;
  depth: number;
  notes?: string[];
  files?: string[];
  events: StatusEvent[];
}

interface DraftList {
  id: string;
  kind: "markdown" | "todo";
  messageId: string | null;
  title: string;
  isPhased: boolean;
  groups: { title: string | null; description: string | null; meta: PhaseMeta; items: DraftItem[] }[];
  updatedAt: number;
}

export const TODO_LIST_ID = "todo";
const TODO_STATUS: Record<string, ChecklistStatus> = { completed: "done", in_progress: "running", pending: "pending" };
// A block repeating at least this share of an earlier list is that list again (re-sent whole), not a new one.
const FULL_REPEAT_SHARE = 0.8;

// Finished answers don't change: their scan is kept, so a streamed event doesn't re-read the whole session.
const SCANNED_MESSAGES = 400;
const scans = new Map<string, ParsedChecklistBlock[]>();
const scanOnce = (text: string) => {
  let blocks = scans.get(text);
  if (!blocks) {
    blocks = scanChecklists(text);
    scans.set(text, blocks);
    if (scans.size > SCANNED_MESSAGES) scans.delete(scans.keys().next().value ?? "");
  }
  return blocks;
};

const itemsOf = (list: DraftList) => list.groups.flatMap((group) => group.items);
const findItem = (list: DraftList, normalized: string) => itemsOf(list).find((item) => isSameItem(item.normalized, normalized));

// The most recent markdown list that already has every item of this block: the block updates it.
const updateTarget = (lists: DraftList[], items: ParsedChecklistItem[]) => {
  const normalized = items.map((item) => normalizeItemText(item.text));
  for (let index = lists.length - 1; index >= 0; index--) {
    const list = lists[index];
    if (list?.kind === "markdown" && normalized.every((text) => findItem(list, text))) return list;
  }
  return null;
};

const latest = (events: StatusEvent[]) => events.reduce<StatusEvent | null>((last, event) => (!last || event.at >= last.at ? event : last), null);

// The tasks decide, except a phase Claude says is blocked (until its tasks are all done) or says is done.
const phaseState = (items: ChecklistItemView[], meta: PhaseMeta): PhaseState => {
  const done = items.filter((item) => item.status === "done").length;
  if ((items.length && done === items.length) || meta.status === "done") return "done";
  if (meta.status === "blocked") return "blocked";
  return done || items.some((item) => item.status === "running") || meta.status === "running" ? "running" : "pending";
};

const listTitle = (groups: DraftList["groups"], title?: string) => {
  if (title) return title;
  if (groups.length > 1) return `Plan en ${groups.length} fases`;
  return groups[0]?.title ?? "Lista de tareas";
};

// When a task left "pendiente" and when it got done: Claude's events, or your mark.
const startOf = (item: DraftItem, markAt: number | null) => {
  const times = item.events.filter((event) => event.status !== "pending").map((event) => event.at);
  if (markAt) times.push(markAt);
  return times.length ? Math.min(...times) : null;
};
const doneAtOf = (item: DraftItem, view: ChecklistItemView, markAt: number | null) => {
  if (view.status !== "done") return null;
  if (view.by === "user" && markAt) return markAt;
  const done = item.events.filter((event) => event.status === "done").map((event) => event.at);
  return done.length ? Math.min(...done) : null;
};

const toView = (list: DraftList, doc: ChecklistDoc): ChecklistView => {
  const marks = doc.marks[list.id] ?? {};
  const phases = list.groups.map((group): ChecklistPhaseView => {
    const items = group.items.map((item): ChecklistItemView => {
      const claude = latest(item.events);
      const claudeStatus = claude?.status ?? "pending";
      const mark = marks[item.key];
      const isUserLatest = Boolean(mark && mark.at > (claude?.at ?? 0));
      const status: ChecklistStatus = mark && isUserLatest ? (mark.done ? "done" : "pending") : claudeStatus;
      return { key: item.key, text: item.text, status, claudeStatus, by: isUserLatest ? "user" : "claude", isUnsent: Boolean(mark && isUserLatest && !mark.sent), depth: item.depth, notes: item.notes, files: item.files };
    });
    const done = items.filter((item) => item.status === "done").length;
    const state = phaseState(items, group.meta);
    const starts = group.items.map((item) => startOf(item, marks[item.key]?.at ?? null)).filter((time): time is number => time !== null);
    const doneTimes = group.items.map((item, index) => doneAtOf(item, items[index] as ChecklistItemView, marks[item.key]?.at ?? null));
    const finishedAt = state === "done" && doneTimes.every((time) => time !== null) && doneTimes.length ? Math.max(...(doneTimes as number[])) : null;
    return { title: group.title, description: group.description, meta: group.meta, items, done, total: items.length, state, startedAt: starts.length ? Math.min(...starts) : null, finishedAt };
  });
  const done = phases.reduce((sum, phase) => sum + phase.done, 0);
  const total = phases.reduce((sum, phase) => sum + phase.total, 0);
  const unsent = phases.reduce((sum, phase) => sum + phase.items.filter((item) => item.isUnsent).length, 0);
  return { id: list.id, kind: list.kind, messageId: list.messageId, title: list.title, isPhased: list.isPhased, phases, done, total, unsent, updatedAt: list.updatedAt };
};

// TodoWrite (or TaskCreate/TaskUpdate): Claude's own task list, the session's live checklist. Its time is that of
// the last task call, so a mark you make after it wins until Claude touches the list again.
const todoDraft = (items: ThreadItem[]): DraftList | null => {
  let lastAt = 0;
  let seen = false;
  let lastSeenAt = 0;
  for (const item of items) {
    lastSeenAt = Math.max(lastSeenAt, item.at ?? 0);
    if (item.kind !== "tool" || !TASK_TOOLS.has(item.name) || item.name === "TaskList" || item.name === "TaskGet") continue;
    seen = true;
    lastAt = item.at ?? lastSeenAt;
  }
  if (!seen) return null;
  const tasks = buildTaskList(items);
  const draftItems = tasks.map((task): DraftItem => {
    const text = task.subject ?? "Tarea";
    const normalized = normalizeItemText(text);
    return { key: `t:${normalized}`, text: task.status === "in_progress" && task.activeForm ? task.activeForm : text, normalized, depth: 0, events: [{ status: TODO_STATUS[task.status ?? ""] ?? "pending", at: lastAt }] };
  });
  return { id: TODO_LIST_ID, kind: "todo", messageId: null, title: "Tareas de Claude", isPhased: false, groups: [{ title: null, description: null, meta: {}, items: draftItems }], updatedAt: lastAt };
};

export const buildSessionChecklists = (items: ThreadItem[], doc: ChecklistDoc): SessionChecklists => {
  const drafts: DraftList[] = [];
  const blocksByMessage: Record<string, ChecklistBlockRole[]> = {};
  let lastAt = 0;
  for (const item of items) {
    lastAt = Math.max(lastAt, item.at ?? 0);
    if (item.kind !== "text" || item.role !== "assistant") continue;
    const blocks = scanOnce(item.text);
    if (!blocks.length) continue;
    const at = item.at ?? lastAt;
    blocksByMessage[item.id] = blocks.map((block, blockIndex): ChecklistBlockRole => {
      const parsed = block.groups.flatMap((group) => group.items);
      const target = updateTarget(drafts, parsed);
      if (target) {
        const changes: ChecklistChange[] = [];
        for (const parsedItem of parsed) {
          const found = findItem(target, normalizeItemText(parsedItem.text));
          if (!found) continue;
          found.events.push({ status: parsedItem.status, at });
          changes.push({ text: found.text, status: parsedItem.status });
        }
        // A plan sent again can bring its phases' new state, owner or dates.
        for (const group of block.groups) {
          if (!group.meta || !group.title) continue;
          const same = target.groups.find((candidate) => candidate.title && normalizeItemText(candidate.title) === normalizeItemText(group.title ?? ""));
          if (same) same.meta = { ...same.meta, ...group.meta, ...(group.meta.status && group.meta.status !== "blocked" ? { blockedReason: undefined } : {}) };
        }
        if (block.title && target.groups.length > 1) target.title = block.title;
        target.updatedAt = Math.max(target.updatedAt, at);
        return parsed.length >= Math.max(2, itemsOf(target).length * FULL_REPEAT_SHARE) ? { role: "list", listId: target.id } : { role: "update", listId: target.id, changes };
      }
      const groups = block.groups.map((group, groupIndex) => ({
        title: group.title,
        description: group.description,
        meta: group.meta ?? {},
        items: group.items.map((parsedItem, itemIndex): DraftItem => ({ key: `${groupIndex}.${itemIndex}`, text: parsedItem.text, normalized: normalizeItemText(parsedItem.text), depth: parsedItem.depth, notes: parsedItem.notes, files: parsedItem.files, events: [{ status: parsedItem.status, at }] })),
      }));
      const id = `${item.id}#${blockIndex}`;
      // A single phase with its own plan data (objective, state…) is still a plan.
      const isPhased = groups.length > 1 || Boolean(block.title) || Object.keys(groups[0]?.meta ?? {}).length > 0;
      drafts.push({ id, kind: "markdown", messageId: item.id, title: listTitle(groups, block.title), isPhased, groups, updatedAt: at });
      return { role: "list", listId: id };
    });
  }
  const todo = todoDraft(items);
  if (todo) drafts.push(todo);
  const lists = Object.fromEntries(drafts.map((draft) => [draft.id, toView(draft, doc)]));
  // The active list is the one Claude touched last (a new list, an update or a TodoWrite call).
  const active = drafts.reduce<DraftList | null>((best, draft) => (!best || draft.updatedAt >= best.updatedAt ? draft : best), null);
  return { lists, blocksByMessage, activeId: active?.id ?? null };
};
