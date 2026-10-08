import type { EdgeNote } from "@/components/edgenotes/edgenotes-types";

export const firstLine = (text: string) => text.trim().split("\n")[0] ?? "";

export const noteLabel = (note: EdgeNote) => note.title.trim() || firstLine(note.body) || "Sin título";

export const isWorkingNote = (note: EdgeNote) => note.status === "working";

// The images go as their paths on disk: Claude opens them with Read.
export const noteMessage = (note: EdgeNote) =>
  [`Nota: ${noteLabel(note)}`, note.body.trim(), note.images?.length ? `Imágenes adjuntas:\n${note.images.map((image) => `- ${image.path}`).join("\n")}` : ""].filter(Boolean).join("\n\n");
