import { queryOptions } from "@tanstack/react-query";
import { apiRequest } from "@/api/client";
import type { Run } from "@/api/types";

export interface PotetoRuleCount {
  rule: string;
  count: number;
  severity: "error" | "warning";
}

export interface PotetoLintRun {
  command: string;
  startedAt: number;
  endedAt: number;
  exitCode: number | null;
  total: number;
  rules: PotetoRuleCount[];
  error: string | null;
  tail: string;
}

export interface PotetoEntry {
  id: string;
  createdAt: number;
  error: string;
  example: string;
  rule: string | null;
  runId: string | null;
  sessionId: string | null;
  globalId: string | null;
  runState: Run["state"] | null;
}

// A rule the user keeps for every project, and how far it got in the selected one.
export interface PotetoGlobalRule {
  id: string;
  createdAt: number;
  error: string;
  example: string;
  presetId: string | null;
  status: "pending" | "applying" | "applied" | "unreported";
  appliedRule: string | null;
}

export interface PotetoPreset {
  id: string;
  title: string;
  detail: string;
  isOn: boolean;
}

export interface PotetoEvidence {
  folder: string;
  at: number;
  count: number;
  files: { name: string; kind: "image" | "video"; at: number }[];
}

export interface PotetoQaRound {
  id: string;
  createdAt: number;
  tag: string | null;
  runId: string | null;
  sessionId: string | null;
  found: number | null;
  fixed: number | null;
  runState: Run["state"] | null;
}

// A message where the user corrected an agent, waiting to be accepted as a rule.
export interface PotetoSuggestion {
  id: string;
  createdAt: number;
  sessionId: string;
  text: string;
}

export interface PotetoState {
  workspaceId: string;
  detected: { tool: string | null; command: string; cwd: string };
  command: string;
  isRunning: boolean;
  lastRun: PotetoLintRun | null;
  entries: PotetoEntry[];
  global: { autoApply: boolean; rules: PotetoGlobalRule[] };
  presets: PotetoPreset[];
  suggestions: PotetoSuggestion[];
  verify: { enabled: boolean; appUrl: string; folder: string };
  evidence: PotetoEvidence[];
  qa: { onRelease: boolean; lastTag: string | null; rounds: PotetoQaRound[] };
}

export const potetoQuery = (workspaceId: string) =>
  queryOptions({
    queryKey: ["workspaces", workspaceId, "poteto"],
    queryFn: ({ signal }) => apiRequest<PotetoState>(`/workspaces/${workspaceId}/poteto`, { signal }),
  });

export const savePotetoCommand = (workspaceId: string, command: string) => apiRequest<PotetoState>(`/workspaces/${workspaceId}/poteto/command`, { method: "PUT", body: { command } });

export const runPotetoLint = (workspaceId: string) => apiRequest<PotetoState>(`/workspaces/${workspaceId}/poteto/lint`, { method: "POST" });

type RunOptions = { model?: string; effort?: string; access?: string };

export const convertPotetoError = (workspaceId: string, body: { error: string; example: string; global: boolean; suggestionId?: string } & RunOptions) =>
  apiRequest<Run>(`/workspaces/${workspaceId}/poteto/convert`, { method: "POST", body });

export const removePotetoEntry = (workspaceId: string, entryId: string) => apiRequest<PotetoState>(`/workspaces/${workspaceId}/poteto/entries/${entryId}`, { method: "DELETE" });

export const applyPotetoRules = (workspaceId: string, body: RunOptions) => apiRequest<Run>(`/workspaces/${workspaceId}/poteto/apply`, { method: "POST", body });

export const setPotetoAutoApply = (workspaceId: string, autoApply: boolean) => apiRequest<PotetoState>(`/workspaces/${workspaceId}/poteto/global/auto`, { method: "PUT", body: { autoApply } });

export const removePotetoGlobalRule = (workspaceId: string, ruleId: string) => apiRequest<PotetoState>(`/workspaces/${workspaceId}/poteto/global/${ruleId}`, { method: "DELETE" });

export const setPotetoPreset = (workspaceId: string, presetId: string, isOn: boolean) => apiRequest<PotetoState>(`/workspaces/${workspaceId}/poteto/presets/${presetId}`, { method: "PUT", body: { isOn } });

export const savePotetoVerify = (workspaceId: string, body: { enabled?: boolean; appUrl?: string }) => apiRequest<PotetoState>(`/workspaces/${workspaceId}/poteto/verify`, { method: "PUT", body });

export const startPotetoQa = (workspaceId: string, body: RunOptions) => apiRequest<Run>(`/workspaces/${workspaceId}/poteto/qa`, { method: "POST", body });

export const setPotetoQaOnRelease = (workspaceId: string, onRelease: boolean) => apiRequest<PotetoState>(`/workspaces/${workspaceId}/poteto/qa`, { method: "PUT", body: { onRelease } });

export const evidenceUrl = (workspaceId: string, folder: string, file: string) => `/api/workspaces/${workspaceId}/poteto/evidence/${encodeURIComponent(folder)}/${encodeURIComponent(file)}`;

export const dismissPotetoSuggestion = (workspaceId: string, suggestionId: string) => apiRequest<PotetoState>(`/workspaces/${workspaceId}/poteto/suggestions/${suggestionId}/dismiss`, { method: "POST" });
