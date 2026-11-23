export type AttachmentFilter = "all" | "image" | "pdf" | "file" | "old";
export type AttachmentSort = "recent" | "size";
export type AttachmentAction = "open" | "copy" | "delete";

export interface FilterEntry {
  id: AttachmentFilter;
  label: string;
}

export interface Attachment {
  name: string;
  original: string;
  at: number;
  size: number;
  extension: string;
  kind: "image" | "pdf" | "file";
  path: string;
  inDatabase: boolean | null;
  // Espacio: el nombre que le pusiste, favorito y carpeta (el archivo en disco no cambia).
  title?: string | null;
  favorite?: boolean;
  folder?: string | null;
}

export interface AttachmentGroup {
  label: string;
  items: Attachment[];
}
