import type { EdgeNote, SortMode } from "../edgenotes-types";

const byMode = (group: EdgeNote[], sortMode: SortMode) => (sortMode === "recent" ? [...group].sort((first, second) => (second.updatedAt ?? 0) - (first.updatedAt ?? 0)) : group);

export const sortNotes = (notes: EdgeNote[], sortMode: SortMode) => [
  ...byMode(
    notes.filter((note) => note.pinned),
    sortMode,
  ),
  ...byMode(
    notes.filter((note) => !note.pinned),
    sortMode,
  ),
];
