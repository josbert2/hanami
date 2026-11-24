import { queryOptions } from "@tanstack/react-query";
import { create } from "zustand";
import { apiRequest } from "@/api/client";

export type KbType = "guia" | "problema" | "pregunta" | "migracion";

export interface KbSummary {
  slug: string;
  title: string;
  type: KbType;
  tags: string[];
  workspace: string;
  source: string;
  updated: string;
  summary: string;
  words: number;
}

export interface KbArticle extends Omit<KbSummary, "summary" | "words"> {
  body: string;
}

export const KB_TYPES: { id: KbType; label: string; singular: string }[] = [
  { id: "guia", label: "Guías", singular: "Guía" },
  { id: "problema", label: "Problemas resueltos", singular: "Problema resuelto" },
  { id: "pregunta", label: "Preguntas", singular: "Pregunta" },
  { id: "migracion", label: "Migraciones", singular: "Migración" },
];

export const kbListQuery = queryOptions({ queryKey: ["kb"], queryFn: ({ signal }) => apiRequest<KbSummary[]>("/kb", { signal }) });
export const kbArticleQuery = (slug: string) => queryOptions({ queryKey: ["kb", slug], queryFn: ({ signal }) => apiRequest<KbArticle>(`/kb/${encodeURIComponent(slug)}`, { signal }) });

// Which article the view shows: Ctrl K opens one directly.
export const useKbStore = create<{ openSlug: string | null; setOpenSlug: (slug: string | null) => void }>((set) => ({
  openSlug: null,
  setOpenSlug: (openSlug) => set({ openSlug }),
}));
