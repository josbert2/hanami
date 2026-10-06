import { DONE_KEY, EDGE_COLOR_COUNT, NOTES_KEY, SAVE_DEBOUNCE_MS, SETTINGS_KEY, SORT_KEY, STAGGER_BASE_MS, STAGGER_STEP_MS, TOAST_HIDE_MS, TOAST_LIFETIME_MS } from "./edgenotes-constants";
import { readEdgeSettings, readStoredDone, readStoredNotes, useEdgeNotesStore } from "./edgenotes-store";
import type { DeckBridge, DeckState, DoneNote, EdgeNote, EdgeSettings, NoteChanges, SortMode } from "./edgenotes-types";
import { createNoteId } from "./utils/create-note-id";
import { isNewNote } from "./utils/is-new-note";
import { saveJsonPref } from "./utils/save-json-pref";
import { sortNotes } from "./utils/sort-notes";

let saveTimer = 0;
let staggerTimer = 0;
let toastTimer = 0;
// The deck registers how to glide a reorder (FLIP) and how to settle its tabs; without the deck these do nothing.
let animateReorder = (mutate: () => void) => mutate();
let applyHoverAnchor: (index: number | null) => void = () => {};

const store = useEdgeNotesStore;

export const registerDeck = (deck: DeckBridge) => {
  animateReorder = deck.animateReorder;
  applyHoverAnchor = deck.applyHoverAnchor;
  return () => {
    animateReorder = (mutate) => mutate();
    applyHoverAnchor = () => {};
  };
};

const persistNotes = () => {
  window.clearTimeout(saveTimer);
  saveTimer = 0;
  saveJsonPref(NOTES_KEY, store.getState().notes);
};
const persistDone = () => saveJsonPref(DONE_KEY, store.getState().done);
const schedulePersist = () => {
  window.clearTimeout(saveTimer);
  saveTimer = window.setTimeout(persistNotes, SAVE_DEBOUNCE_MS);
};

export const flushNotes = () => {
  if (saveTimer) persistNotes();
};
export const saveNotesNow = persistNotes;

const setNotes = (notes: EdgeNote[]) => store.setState({ notes });
const findNote = (id: string) => store.getState().notes.find((note) => note.id === id);

const pulseStagger = () => {
  store.setState({ isStaggered: true });
  window.clearTimeout(staggerTimer);
  staggerTimer = window.setTimeout(() => store.setState({ isStaggered: false }), store.getState().notes.length * STAGGER_STEP_MS + STAGGER_BASE_MS);
};

export const setDeckState = (next: DeckState) => {
  const current = store.getState().deckState;
  if (current === next) return;
  store.setState({ deckState: next });
  if (current === "collapsed" || next === "collapsed") pulseStagger();
};

export const setHovered = (hoveredIndex: number | null) => store.setState({ hoveredIndex });

export const closeContextMenu = () => store.setState({ contextMenu: null });

export const hideEdgeToast = () => {
  window.clearTimeout(toastTimer);
  store.setState((current) => ({ toast: current.toast ? { ...current.toast, undo: null } : null, isToastShown: false }));
  window.setTimeout(() => {
    if (!store.getState().toast?.undo) store.setState({ isToastHidden: true });
  }, TOAST_HIDE_MS);
};

const showToast = (text: string, undo: () => void) => {
  store.setState({ toast: { text, undo }, isToastHidden: false });
  requestAnimationFrame(() => store.setState({ isToastShown: true }));
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(hideEdgeToast, TOAST_LIFETIME_MS);
};

export const undoEdgeToast = () => {
  const undo = store.getState().toast?.undo;
  hideEdgeToast();
  undo?.();
};

export const openNote = (id: string, focusField: "title" | "body" = "body") => {
  const opened = findNote(id);
  store.setState({ openId: id, focusField });
  if (opened && isNewNote(opened)) {
    setNotes(store.getState().notes.map((note) => (note.id === id ? { ...note, seenAt: Date.now() } : note)));
    persistNotes();
  }
  setDeckState("expanded");
};

const resetDeck = () => {
  store.setState({ openId: null, hoveredIndex: null });
  applyHoverAnchor(null);
  setDeckState("collapsed");
};

export const collapseDeck = () => {
  flushNotes();
  closeContextMenu();
  resetDeck();
};

const newNote = (): EdgeNote => ({ id: createNoteId(), title: "", body: "", color: store.getState().notes.length % EDGE_COLOR_COUNT, pinned: false, createdAt: Date.now(), updatedAt: Date.now(), seenAt: Date.now() });

export const createNote = () => {
  const note = newNote();
  setNotes([...store.getState().notes, note]);
  persistNotes();
  return note;
};

export const addNoteFromDeck = () => openNote(createNote().id, "title");

const reinsert = (note: EdgeNote, index: number) => {
  const notes = [...store.getState().notes];
  notes.splice(Math.max(0, index), 0, note);
  setNotes(notes);
  persistNotes();
};

export const deleteNote = (id: string) => {
  const note = findNote(id);
  if (!note) return;
  const index = store.getState().notes.indexOf(note);
  setNotes(store.getState().notes.filter((candidate) => candidate !== note));
  persistNotes();
  resetDeck();
  showToast(`${note.title.trim() || "La nota"} eliminada`, () => reinsert(note, index));
};

export const completeNote = (id: string) => {
  flushNotes();
  const note = findNote(id);
  if (!note) return null;
  const index = store.getState().notes.indexOf(note);
  const record: DoneNote = { ...note, completedAt: Date.now() };
  store.setState((current) => ({ notes: current.notes.filter((candidate) => candidate !== note), done: [record, ...current.done] }));
  persistNotes();
  persistDone();
  resetDeck();
  showToast(`${note.title.trim() || "La nota"} cumplida`, () => {
    store.setState((current) => ({ done: current.done.filter((entry) => entry !== record) }));
    persistDone();
    reinsert(note, index);
  });
  return record;
};

export const restoreNote = (record: DoneNote) => {
  const { completedAt: _completedAt, ...note } = record;
  store.setState((current) => ({ done: current.done.filter((entry) => entry !== record), notes: [...current.notes, { ...note, updatedAt: Date.now(), seenAt: Date.now() }] }));
  persistDone();
  persistNotes();
};

export const forgetDone = (record: DoneNote) => {
  store.setState((current) => ({ done: current.done.filter((entry) => entry !== record) }));
  persistDone();
};

export const togglePin = (id: string) => {
  const note = findNote(id);
  if (!note) return;
  const isPinned = !note.pinned;
  animateReorder(() => {
    setNotes(store.getState().notes.map((candidate) => (candidate.id === id ? { ...candidate, pinned: isPinned } : candidate)));
    persistNotes();
  });
  showToast(isPinned ? "Nota fijada" : "Nota soltada", () => togglePin(id));
};

export const setNoteColor = (id: string, color: number) => {
  setNotes(store.getState().notes.map((note) => (note.id === id ? { ...note, color } : note)));
  persistNotes();
};

export const cycleNoteColor = (id: string) => {
  const note = findNote(id);
  if (note) setNoteColor(id, (note.color + 1) % EDGE_COLOR_COUNT);
};

export const updateNote = (id: string, changes: NoteChanges) => {
  if (!findNote(id)) return;
  setNotes(store.getState().notes.map((note) => (note.id === id ? { ...note, ...changes, updatedAt: Date.now(), seenAt: Date.now() } : note)));
  schedulePersist();
};

export const markNoteSeen = (id: string) => {
  const note = findNote(id);
  if (!note || !isNewNote(note)) return;
  setNotes(store.getState().notes.map((candidate) => (candidate.id === id ? { ...candidate, seenAt: Date.now() } : candidate)));
  persistNotes();
};

export const setSortMode = (mode: SortMode) => {
  animateReorder(() => store.setState({ sortMode: mode }));
  saveJsonPref(SORT_KEY, mode);
};

export const toggleSortMode = () => setSortMode(store.getState().sortMode === "recent" ? "manual" : "recent");

// Dragging only reorders within the same pin group, so "pinned first" stays true; it's saved on release.
export const moveNote = (fromIndex: number, toIndex: number) => {
  const ordered = sortNotes(store.getState().notes, store.getState().sortMode);
  const [moved] = ordered.splice(fromIndex, 1);
  if (!moved) return;
  ordered.splice(toIndex, 0, moved);
  setNotes(ordered);
  if (store.getState().sortMode !== "manual") {
    store.setState({ sortMode: "manual" });
    saveJsonPref(SORT_KEY, "manual");
  }
};

export const saveEdgeSettings = (changes: Partial<EdgeSettings>) => {
  const next = { ...store.getState().settings, ...changes };
  saveJsonPref(SETTINGS_KEY, next);
  store.setState({ settings: next });
  if (!next.enabled) collapseDeck();
};

// Another tab (or the restore from the server) changed the notes: reload unless one is being edited.
const onStorage = (event: StorageEvent) => {
  if (event.key === NOTES_KEY && store.getState().deckState !== "expanded") setNotes(readStoredNotes());
  if (event.key === DONE_KEY) store.setState({ done: readStoredDone() });
  if (event.key === SETTINGS_KEY) {
    const settings = readEdgeSettings();
    store.setState({ settings });
    if (!settings.enabled) collapseDeck();
  }
};
window.addEventListener("storage", onStorage);
