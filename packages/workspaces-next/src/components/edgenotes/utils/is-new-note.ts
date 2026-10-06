import { NEW_GRACE_MS } from "../edgenotes-constants";
import type { EdgeNote } from "../edgenotes-types";

export const isNewNote = (note: EdgeNote) => !note.seenAt || (note.updatedAt ?? 0) > note.seenAt + NEW_GRACE_MS;
