import { useMemo } from "react";
import { create } from "zustand";
import { readStoredJson } from "@/utils/read-stored-json";
import { DEFAULT_EDGE_SETTINGS, DONE_KEY, EDGE_PALETTES, NOTES_KEY, OLD_WELCOME_BODY, SEEN_KEY, SETTINGS_KEY, SORT_KEY, WELCOME_BODY } from "./edgenotes-constants";
import type { DeckState, DoneNote, EdgeNote, EdgeSettings, EdgeToast, SortMode } from "./edgenotes-types";
import { createNoteId } from "./utils/create-note-id";
import { saveJsonPref } from "./utils/save-json-pref";
import { sortNotes } from "./utils/sort-notes";

export interface ContextMenuState {
  noteId: string;
  left: number;
  top: number;
}

interface EdgeNotesState {
  notes: EdgeNote[];
  done: DoneNote[];
  settings: EdgeSettings;
  sortMode: SortMode;
  deckState: DeckState;
  openId: string | null;
  focusField: "title" | "body";
  hoveredIndex: number | null;
  draggingIndex: number | null;
  isStaggered: boolean;
  toast: EdgeToast | null;
  isToastHidden: boolean;
  isToastShown: boolean;
  contextMenu: ContextMenuState | null;
}

export const readEdgeSettings = (): EdgeSettings => ({ ...DEFAULT_EDGE_SETTINGS, ...(readStoredJson<Partial<EdgeSettings> | null>(SETTINGS_KEY, {}) ?? {}) });
export const readStoredNotes = () => readStoredJson<EdgeNote[] | null>(NOTES_KEY, []) ?? [];
export const readStoredDone = () => readStoredJson<DoneNote[] | null>(DONE_KEY, []) ?? [];
const readSortMode = (): SortMode => (readStoredJson<unknown>(SORT_KEY, "manual") === "recent" ? "recent" : "manual");

// New = created or changed somewhere and not opened yet. The first time this runs, the notes you already had count as
// seen, so they don't all light up. The welcome note you never edited gets the current tips.
const loadInitialNotes = () => {
  let notes = readStoredNotes();
  let didChange = false;
  if (!readStoredJson<boolean | null>(SEEN_KEY, false)) {
    notes = notes.map((note) => ({ ...note, seenAt: note.seenAt ?? note.updatedAt ?? Date.now() }));
    saveJsonPref(NOTES_KEY, notes);
    saveJsonPref(SEEN_KEY, true);
  }
  notes = notes.map((note) => {
    if (note.body !== OLD_WELCOME_BODY) return note;
    didChange = true;
    return { ...note, body: WELCOME_BODY };
  });
  if (!notes.length) {
    notes = [{ id: createNoteId(), title: "Bienvenida", body: WELCOME_BODY, color: 0, pinned: false, createdAt: Date.now(), updatedAt: Date.now() }];
    didChange = true;
  }
  if (didChange) saveJsonPref(NOTES_KEY, notes);
  return notes;
};

export const useEdgeNotesStore = create<EdgeNotesState>(() => ({
  notes: loadInitialNotes(),
  done: readStoredDone(),
  settings: readEdgeSettings(),
  sortMode: readSortMode(),
  deckState: "collapsed",
  openId: null,
  focusField: "body",
  hoveredIndex: null,
  draggingIndex: null,
  isStaggered: false,
  toast: null,
  isToastHidden: true,
  isToastShown: false,
  contextMenu: null,
}));

export const edgePalette = (settings: EdgeSettings) => EDGE_PALETTES[settings.palette] ?? EDGE_PALETTES.pastel;
export const edgeColorOf = (note: EdgeNote, settings: EdgeSettings) => EDGE_PALETTES[settings.palette]?.[note.color] ?? EDGE_PALETTES.pastel[0] ?? "";

export const useSortedNotes = () => {
  const notes = useEdgeNotesStore((state) => state.notes);
  const sortMode = useEdgeNotesStore((state) => state.sortMode);
  return useMemo(() => sortNotes(notes, sortMode), [notes, sortMode]);
};
