import type { EdgeNote } from "@/components/edgenotes/edgenotes-types";

export const firstLine = (text: string) => text.trim().split("\n")[0] ?? "";

export const noteLabel = (note: EdgeNote) => note.title.trim() || firstLine(note.body) || "Sin título";

export const isWorkingNote = (note: EdgeNote) => note.status === "working";

export const noteMessage = (note: EdgeNote) => [`Nota: ${noteLabel(note)}`, note.body.trim()].filter(Boolean).join("\n\n");
