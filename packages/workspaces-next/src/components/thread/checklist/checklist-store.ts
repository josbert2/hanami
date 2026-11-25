import { create } from "zustand";
import { readRaw, writeRaw } from "@/live/profile-scope";
import type { SessionChecklists } from "./checklist-model";
import { CHECKLIST_NOTE_HEADER } from "./checklist-parse";

/** What you marked on an item: it wins over Claude's state until Claude writes a newer one. */
export interface ChecklistMark {
  done: boolean;
  at: number;
  /** Already told to Claude (it went with one of your messages). */
  sent: boolean;
  text: string;
}

export interface ChecklistDoc {
  marks: Record<string, Record<string, ChecklistMark>>;
  hidden: string[];
  /** The plan panel stays open and floating (Fijar), across reloads. */
  isPinned: boolean;
  /** The list the panel shows; none means the session's active one. */
  panelListId: string | null;
  /** The lists kept in sync with a task in Tareas, with that task's link. */
  tareas: Record<string, TareasLink>;
}

export interface TareasLink {
  url: string | null;
  project: string | null;
}

const EMPTY_DOC: ChecklistDoc = { marks: {}, hidden: [], isPinned: false, panelListId: null, tareas: {} };
const KEY_PREFIX = "lens-ws-checklist-";
// The server only keeps prefs keys of this shape (db.mjs), so a session id outside it stays in this tab.
const STORABLE_ID = /^[\w-]+$/;

// One key per session, outside the profile scope (a session belongs to its workspace, not to a profile) and sent to
// /api/prefs right away instead of waiting for the prefs mirror: prefs.json is applied over localStorage on every
// load, so a reload right after a click must already find it there.
const keyOf = (sessionId: string) => `${KEY_PREFIX}${sessionId}`;
const docs = new Map<string, ChecklistDoc>();

const parseDoc = (raw: string | null): ChecklistDoc => {
  if (!raw) return EMPTY_DOC;
  try {
    const value: unknown = JSON.parse(raw);
    if (!value || typeof value !== "object") return EMPTY_DOC;
    const record = value as Partial<ChecklistDoc>;
    return { marks: record.marks && typeof record.marks === "object" ? record.marks : {}, hidden: Array.isArray(record.hidden) ? record.hidden : [], isPinned: record.isPinned === true, panelListId: typeof record.panelListId === "string" ? record.panelListId : null, tareas: record.tareas && typeof record.tareas === "object" ? record.tareas : {} };
  } catch {
    return EMPTY_DOC;
  }
};

export const checklistDocOf = (sessionId: string | null): ChecklistDoc => {
  if (!sessionId) return EMPTY_DOC;
  let doc = docs.get(sessionId);
  if (!doc) {
    doc = parseDoc(STORABLE_ID.test(sessionId) ? readRaw(keyOf(sessionId)) : null);
    docs.set(sessionId, doc);
  }
  return doc;
};

const saveDoc = (sessionId: string, doc: ChecklistDoc) => {
  docs.set(sessionId, doc);
  if (!STORABLE_ID.test(sessionId)) return;
  const text = JSON.stringify(doc);
  writeRaw(keyOf(sessionId), text);
  void fetch("/api/prefs", { method: "PUT", keepalive: true, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ [keyOf(sessionId)]: text }) }).catch(() => {});
};

// The latest checklists each open session showed, so the composer can tell Claude only what you marked and still holds.
const shownChecklists = new Map<string, SessionChecklists>();
export const rememberShownChecklists = (sessionId: string, checklists: SessionChecklists) => shownChecklists.set(sessionId, checklists);

const NO_CHECKLISTS: SessionChecklists = { lists: {}, blocksByMessage: {}, activeId: null };

interface ChecklistStoreState {
  version: number;
  /** The session on screen and its checklists, for the header's plan button and panel. */
  current: { sessionId: string | null; checklists: SessionChecklists };
  /** Opened (not pinned) for this session; a click outside or Esc closes it. */
  openSessionId: string | null;
  setCurrent: (sessionId: string | null, checklists: SessionChecklists) => void;
  toggle: (sessionId: string, listId: string, itemKey: string, text: string, done: boolean, isClaudeDone: boolean) => void;
  /** Claude did the task you sent it: done, and nothing to tell it. */
  resolve: (sessionId: string, listId: string, itemKey: string, text: string) => void;
  hide: (sessionId: string, listId: string) => void;
  openPanel: (sessionId: string, listId?: string | null) => void;
  closePanel: () => void;
  setPinned: (sessionId: string, isPinned: boolean) => void;
  /** Starts (or updates, or with null stops) keeping a list in sync with Tareas. */
  setTareas: (sessionId: string, listId: string, link: TareasLink | null) => void;
}

export const useChecklistStore = create<ChecklistStoreState>((set) => {
  const update = (sessionId: string, change: (doc: ChecklistDoc) => ChecklistDoc) => {
    saveDoc(sessionId, change(checklistDocOf(sessionId)));
    set((state) => ({ version: state.version + 1 }));
  };
  return {
    version: 0,
    current: { sessionId: null, checklists: NO_CHECKLISTS },
    openSessionId: null,
    setCurrent: (sessionId, checklists) => set({ current: { sessionId, checklists } }),
    toggle: (sessionId, listId, itemKey, text, done, isClaudeDone) =>
      update(sessionId, (doc) => {
        const listMarks = { ...doc.marks[listId] };
        const previous = listMarks[itemKey];
        // Back to what Claude says, before Claude heard otherwise: nothing to tell it, the mark just goes away.
        if (done === isClaudeDone && (!previous || !previous.sent)) delete listMarks[itemKey];
        else listMarks[itemKey] = { done, at: Date.now(), sent: false, text };
        return { ...doc, marks: { ...doc.marks, [listId]: listMarks } };
      }),
    resolve: (sessionId, listId, itemKey, text) =>
      update(sessionId, (doc) => ({ ...doc, marks: { ...doc.marks, [listId]: { ...doc.marks[listId], [itemKey]: { done: true, at: Date.now(), sent: true, text } } } })),
    hide: (sessionId, listId) => update(sessionId, (doc) => ({ ...doc, hidden: [...doc.hidden.filter((id) => id !== listId), listId] })),
    openPanel: (sessionId, listId = null) => {
      update(sessionId, (doc) => ({ ...doc, panelListId: listId, hidden: listId ? doc.hidden.filter((id) => id !== listId) : doc.hidden }));
      set({ openSessionId: sessionId });
    },
    closePanel: () => set({ openSessionId: null }),
    setTareas: (sessionId, listId, link) =>
      update(sessionId, (doc) => {
        const { [listId]: _previous, ...rest } = doc.tareas;
        return { ...doc, tareas: link ? { ...rest, [listId]: link } : rest };
      }),
    setPinned: (sessionId, isPinned) => {
      update(sessionId, (doc) => ({ ...doc, isPinned }));
      set({ openSessionId: isPinned ? sessionId : null });
    },
  };
});

export const useChecklistDoc = (sessionId: string | null) => {
  useChecklistStore((state) => state.version);
  return checklistDocOf(sessionId);
};

// What travels with your next message: the items you marked or unmarked that Claude hasn't heard about and that
// still read that way.
export const checklistNoteFor = (sessionId: string | null) => {
  if (!sessionId) return "";
  const lines: string[] = [];
  for (const list of Object.values(shownChecklists.get(sessionId)?.lists ?? {})) {
    for (const phase of list.phases) {
      for (const item of phase.items) {
        if (!item.isUnsent) continue;
        const where = list.isPhased && phase.title ? ` (${phase.title})` : "";
        lines.push(item.status === "done" ? `- [x] ${item.text}${where}` : `- [ ] ${item.text}${where} — lo desmarqué`);
      }
    }
  }
  return lines.length ? `${CHECKLIST_NOTE_HEADER}\n${lines.join("\n")}` : "";
};

// Once a message went out, every pending mark counts as told (also the ones Claude overrode meanwhile).
export const markChecklistSent = (sessionId: string | null) => {
  if (!sessionId) return;
  const doc = checklistDocOf(sessionId);
  if (!Object.values(doc.marks).some((listMarks) => Object.values(listMarks).some((mark) => !mark.sent))) return;
  const marks = Object.fromEntries(Object.entries(doc.marks).map(([listId, listMarks]) => [listId, Object.fromEntries(Object.entries(listMarks).map(([key, mark]) => [key, { ...mark, sent: true }]))]));
  saveDoc(sessionId, { ...doc, marks });
  useChecklistStore.setState((state) => ({ version: state.version + 1 }));
};
