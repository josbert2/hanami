import { queryOptions } from "@tanstack/react-query";
import { apiRequest } from "@/api/client";

export type DirectorFileKey = "contexto" | "progreso" | "aprendido";

export interface DirectorConfig {
  verifyCommand: string;
  rules: string;
  useRepoDocs: boolean;
  updateDocs: boolean;
  skills: string[];
  agents: string[];
}

export interface DirectorSkill {
  name: string;
  description: string;
  kind: "skill" | "comando";
  origin: "proyecto" | "tuyo";
}

export interface DirectorAgent {
  id: string;
  name: string;
  description: string;
  origin: "proyecto" | "tuyo" | "workspaces";
}

export interface DirectorHistoryEntry {
  runId: string;
  sessionId: string | null;
  title: string;
  state: string;
  startedAt: number;
  endedAt: number;
  files: { path: string; add: number; del: number }[];
  errorText: string | null;
}

export interface DirectorState {
  workspaceId: string;
  folder: string;
  config: DirectorConfig;
  files: Record<DirectorFileKey, { title: string; path: string; text: string }>;
  repoDocs: string[];
  available: { skills: DirectorSkill[]; agents: DirectorAgent[] };
  history: DirectorHistoryEntry[];
}

export const directorQuery = (workspaceId: string) =>
  queryOptions({
    queryKey: ["workspaces", workspaceId, "director"],
    queryFn: ({ signal }) => apiRequest<DirectorState>(`/workspaces/${workspaceId}/director`, { signal }),
  });

export const saveDirectorConfig = (workspaceId: string, config: Partial<DirectorConfig>) =>
  apiRequest<DirectorState>(`/workspaces/${workspaceId}/director/config`, { method: "PUT", body: config });

export const saveDirectorFile = (workspaceId: string, key: DirectorFileKey, text: string) =>
  apiRequest<DirectorState>(`/workspaces/${workspaceId}/director/files/${key}`, { method: "PUT", body: { text } });
