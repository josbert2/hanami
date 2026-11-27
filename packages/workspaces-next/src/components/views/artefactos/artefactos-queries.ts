import { queryOptions } from "@tanstack/react-query";
import { create } from "zustand";
import { apiRequest } from "@/api/client";

// Artefactos (packages/workspaces/artefactos.mjs): lo que el agente arma para ver al lado del chat.
export type ArtefactoTipo = "html" | "react" | "svg" | "mermaid" | "markdown";

export interface Artefacto {
  id: string;
  titulo: string;
  tipo: ArtefactoTipo;
  workspaceId: string | null;
  sessionId: string | null;
  creado: string;
  actualizado: string;
  versiones: number;
  /** Publicado en Lens Sync (sync.josbert.dev/a/<id>): su link y la versión que tiene. */
  publicado?: { url: string; version: number; at: string };
}

export const TIPO_LABELS: Record<ArtefactoTipo, string> = { html: "Página", react: "Componente", svg: "Gráfico", mermaid: "Diagrama", markdown: "Documento" };
export const TIPO_EXTENSION: Record<ArtefactoTipo, string> = { html: "html", react: "tsx", svg: "svg", mermaid: "mmd", markdown: "md" };

export const artefactosQuery = queryOptions({ queryKey: ["artefactos"], queryFn: ({ signal }) => apiRequest<Artefacto[]>("/artefactos", { signal }) });
export const artefactoFuenteQuery = (id: string, version: number) =>
  queryOptions({
    queryKey: ["artefactos", id, "fuente", version],
    queryFn: async ({ signal }) => {
      const response = await fetch(`/api/artefactos/${encodeURIComponent(id)}/fuente/${version}`, { signal });
      return response.ok ? response.text() : "";
    },
    staleTime: Infinity,
  });
export const artefactoUrl = (id: string, version?: number) => `/api/artefactos/${encodeURIComponent(id)}/ver${version ? `/${version}` : ""}`;

// El abierto (en la vista y en el panel al lado del chat) y su versión; 0 = la última.
interface ArtefactosState {
  openId: string | null;
  version: number;
  open: (id: string | null, version?: number) => void;
  setVersion: (version: number) => void;
}
export const useArtefactosStore = create<ArtefactosState>((set) => ({
  openId: null,
  version: 0,
  open: (openId, version = 0) => set({ openId, version }),
  setVersion: (version) => set({ version }),
}));

export const publicarArtefacto = (id: string) => apiRequest<Artefacto>(`/artefactos/${encodeURIComponent(id)}/publicar`, { method: "POST" });
export const despublicarArtefacto = (id: string) => apiRequest<Artefacto>(`/artefactos/${encodeURIComponent(id)}/publicar`, { method: "DELETE" });
