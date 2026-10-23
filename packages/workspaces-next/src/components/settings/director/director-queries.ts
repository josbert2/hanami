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
  ecc: DirectorEccSwitches;
  vault: DirectorVaultConfig;
}

export interface DirectorVaultConfig {
  enabled: boolean;
  root: string;
}

export interface DirectorVaultState extends DirectorVaultConfig {
  folder: string;
  exists: boolean;
  notes: Record<"bugs" | "features" | "runs" | "decisions" | "glossary", number>;
  lastSync: { at: number; notes: number; error: string | null } | null;
}

export interface DirectorEccSwitches {
  sources: boolean;
  verify: boolean;
  learn: boolean;
  instincts: boolean;
}

export interface DirectorInstinct {
  id: string;
  trigger: string;
  confidence: number;
  domain: string;
  action: string;
  updatedAt: number;
}

export interface DirectorEccState {
  installed: boolean;
  version: string | null;
  root: string | null;
  project: { id: string; name: string; observations: number } | null;
  instincts: DirectorInstinct[];
  analysis: { running: boolean; startedAt: number; finishedAt: number | null; error: string | null } | null;
}

export interface DirectorSkill {
  name: string;
  description: string;
  kind: "skill" | "comando";
  origin: "proyecto" | "tuyo" | "ecc";
}

export interface DirectorAgent {
  id: string;
  name: string;
  description: string;
  origin: "proyecto" | "tuyo" | "workspaces" | "ecc";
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
  steps?: DirectorRunSteps | null;
}

export type DirectorStepName = "ubica" | "reproduce" | "arregla" | "verifica" | "documenta";

export interface DirectorRunSteps {
  counts: Record<DirectorStepName, number>;
  order: DirectorStepName[];
  stoppedAt: DirectorStepName | null;
}

export interface DirectorState {
  workspaceId: string;
  folder: string;
  config: DirectorConfig;
  files: Record<DirectorFileKey, { title: string; path: string; text: string }>;
  repoDocs: string[];
  available: { skills: DirectorSkill[]; agents: DirectorAgent[] };
  history: DirectorHistoryEntry[];
  ecc: DirectorEccState;
  vault: DirectorVaultState;
}

export const directorQuery = (workspaceId: string) =>
  queryOptions({
    queryKey: ["workspaces", workspaceId, "director"],
    queryFn: ({ signal }) => apiRequest<DirectorState>(`/workspaces/${workspaceId}/director`, { signal }),
  });

export const saveDirectorConfig = (workspaceId: string, config: Partial<DirectorConfig>) =>
  apiRequest<DirectorState>(`/workspaces/${workspaceId}/director/config`, { method: "PUT", body: config });

export const syncDirectorVault = (workspaceId: string) => apiRequest<DirectorState>(`/workspaces/${workspaceId}/director/vault/sync`, { method: "POST" });

export const analyzeDirectorEcc = (workspaceId: string) => apiRequest<DirectorState>(`/workspaces/${workspaceId}/director/ecc/analyze`, { method: "POST" });

export const saveDirectorFile = (workspaceId: string, key: DirectorFileKey, text: string) =>
  apiRequest<DirectorState>(`/workspaces/${workspaceId}/director/files/${key}`, { method: "PUT", body: { text } });
