import { apiRequest } from "./client";

export type TeamAgentState = "idle" | "working" | "approval" | "question" | "error" | "finished";

export interface TeamAgentProfile {
  id: string;
  name: string;
  label: string;
}

export interface TeamAgent {
  number: number;
  /** The role from the Agentes library, or null for a plain «Agente N». */
  profile?: TeamAgentProfile | null;
  /** Which of the four Gather faces it wears (1-4); null for its own number's. */
  face?: number | null;
  /** A Gather character sheet from the asset bank («avatars/…png»); wins over face. */
  character?: string | null;
  sessionId: string | null;
  runId: string | null;
  task: string | null;
  startedAt: number | null;
  state: TeamAgentState;
  activity: string | null;
  lastState: string | null;
  waitingFor: { label: string; number: number | null; file: string } | null;
}

export interface TeamQueueItem {
  id: string;
  text: string;
  agent: number | null;
  at: number;
  error: string | null;
}

export type TeamLogKind = "you" | "took" | "done" | "failed" | "stopped";

export interface TeamLogEntry {
  id: string;
  at: number;
  kind: TeamLogKind;
  agent: number | null;
  text: string;
  /** For done/failed: the start of what the agent said last. */
  reply?: string;
}

export interface TeamSnapshot {
  size: number;
  agents: TeamAgent[];
  queue: TeamQueueItem[];
  log: TeamLogEntry[];
}

export const teamQueryKey = (sessionId: string) => ["team", sessionId] as const;
export const allTeamsQueryKey = ["team", "*"] as const;

export interface SessionTeam extends TeamSnapshot {
  parentSessionId: string;
  workspaceId: string;
}

export const fetchAllTeams = (signal?: AbortSignal) => apiRequest<SessionTeam[]>("/team", { signal });

export const fetchTeam = (sessionId: string, signal?: AbortSignal) => apiRequest<TeamSnapshot>(`/team/${sessionId}`, { signal });

export const assignTeamTasks = (sessionId: string, body: { workspaceId: string; title: string; tasks: string[]; agent?: number | null }) =>
  apiRequest<TeamSnapshot>(`/team/${sessionId}/assign`, { method: "POST", body });

export const setTeamSize = (sessionId: string, workspaceId: string, size: number) =>
  apiRequest<TeamSnapshot>(`/team/${sessionId}/size`, { method: "POST", body: { workspaceId, size } });

export const removeTeamQueued = (sessionId: string, itemId: string) => apiRequest<TeamSnapshot>(`/team/${sessionId}/queue/${itemId}`, { method: "DELETE" });

export const customizeTeamAgent = (sessionId: string, number: number, body: { workspaceId: string; profileId?: string | null; face?: number | null; character?: string | null }) =>
  apiRequest<TeamSnapshot>(`/team/${sessionId}/agents/${number}/customize`, { method: "POST", body });

export const messageTeamAgent = (sessionId: string, number: number, body: { workspaceId: string; text: string }) =>
  apiRequest<TeamSnapshot>(`/team/${sessionId}/agents/${number}/message`, { method: "POST", body });
