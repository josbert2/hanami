import type { AttachmentFilter, FilterEntry } from "./attachments-types";

export const ATTACHMENT_FILTERS: FilterEntry[] = [
  { id: "all", label: "Todos" },
  { id: "image", label: "Imágenes" },
  { id: "pdf", label: "PDF" },
  { id: "file", label: "Otros" },
  { id: "old", label: "Más de 30 días" },
];
export const KIND_FILTERS: AttachmentFilter[] = ["image", "pdf", "file"];
export const OLD_AFTER_MS = 30 * 86_400_000;
export const GHOST_CARDS = 8;
export const ATTACHMENTS_QUERY_KEY = ["attachments"];
export const KILOBYTE = 1024;
