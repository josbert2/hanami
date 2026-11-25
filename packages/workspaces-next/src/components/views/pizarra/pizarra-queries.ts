import { queryOptions } from "@tanstack/react-query";
import { apiRequest } from "@/api/client";

// The workspace's whiteboards (pizarra.mjs on the server): the list, one board with its scene, and the saves.

export interface PizarraMeta {
  id: string;
  name: string;
  workspaceId: string;
  createdAt: number;
  updatedAt: number;
  by: string;
  count: number;
  pending: number;
}

export type PizarraPending =
  | { id: string; at: number; kind: "skeleton"; elements: Record<string, unknown>[] }
  | { id: string; at: number; kind: "mermaid"; code: string; x: number | null; y: number | null }
  | { id: string; at: number; kind: "delete"; ids: string[] };

export interface Pizarra {
  id: string;
  name: string;
  workspaceId: string;
  updatedAt: number;
  elements: Record<string, unknown>[];
  appState: Record<string, unknown>;
  files: Record<string, unknown>;
  pending: PizarraPending[];
}

const base = (workspaceId: string) => `/workspaces/${encodeURIComponent(workspaceId)}/pizarras`;

export const pizarraListQuery = (workspaceId: string) =>
  queryOptions({
    queryKey: ["pizarras", workspaceId],
    queryFn: ({ signal }) => apiRequest<PizarraMeta[]>(base(workspaceId), { signal }),
  });

export const fetchPizarra = (workspaceId: string, id: string) => apiRequest<Pizarra>(`${base(workspaceId)}/${encodeURIComponent(id)}`);

export const createPizarra = (workspaceId: string, name: string) => apiRequest<PizarraMeta>(base(workspaceId), { method: "POST", body: { name } });

export const savePizarra = (workspaceId: string, id: string, body: { elements?: unknown[]; appState?: unknown; files?: unknown; name?: string; consumed?: string[] }) =>
  apiRequest<PizarraMeta>(`${base(workspaceId)}/${encodeURIComponent(id)}`, { method: "PUT", body });

export const deletePizarra = (workspaceId: string, id: string) => apiRequest(`${base(workspaceId)}/${encodeURIComponent(id)}`, { method: "DELETE" });
