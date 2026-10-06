import type { NotesTabEntry } from "./notes-types";

export const NOTES_TABS: NotesTabEntry[] = [
  { id: "active", label: "Activas" },
  { id: "working", label: "En curso" },
  { id: "done", label: "Cumplidas" },
  { id: "pinned", label: "Fijadas" },
];

export const DAY_MS = 86_400_000;
export const SAVE_HINT_MS = 1400;
export const EDITED_AFTER_MS = 60_000;
export const EDGE_PREVIEW_NEIGHBORS = 2;
export const EDGE_PREVIEW_TOP_PX = 16;
export const EDGE_PREVIEW_STEP_PX = 72;
export const EDGE_PREVIEW_TAB_CHARS = 24;
export const EDGE_PREVIEW_BODY_CHARS = 90;
export const SEND_SESSIONS_PER_WORKSPACE = 8;
export const SEND_FALLBACK_COLOR = "#888";
