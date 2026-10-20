import { useCallback, useEffect, useRef, useState } from "react";
import type { WorkspaceAgent, ImagePayload, MockupAssist, AgentConfig, MockupInfo, MockupItem, MockupNote, Run, Skill, Workspace, WorkspaceDesignSystem } from "./types";

// Workspaces' API (proxied from 4360): the same routes its own Mockups view uses.
export const api = async <Result>(path: string, init?: { method?: string; body?: unknown }): Promise<Result> => {
  const response = await fetch(`/api${path}`, {
    method: init?.method ?? "GET",
    headers: init?.body === undefined ? undefined : { "Content-Type": "application/json" },
    body: init?.body === undefined ? undefined : JSON.stringify(init.body),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error((data as { error?: string }).error ?? `Error ${response.status}`);
  return data as Result;
};

// A tiny polled fetch: loads now, again every `intervalMs` while the tab is visible, and on demand.
export const usePoll = <Result>(path: string | null, intervalMs: number) => {
  const [data, setData] = useState<Result | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const pathRef = useRef(path);
  pathRef.current = path;
  const load = useCallback(async () => {
    const current = pathRef.current;
    if (!current) return;
    try {
      const next = await api<Result>(current);
      if (pathRef.current === current) {
        setData(next);
        setError(null);
      }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    }
  }, []);
  useEffect(() => {
    setData(undefined);
    if (!path) return;
    void load();
    const timer = window.setInterval(() => document.visibilityState === "visible" && void load(), intervalMs);
    return () => window.clearInterval(timer);
  }, [path, intervalMs, load]);
  return { data, error, reload: load };
};

export const useWorkspaces = () => usePoll<Workspace[]>("/workspaces", 60_000);
export const useMockups = (workspaceId: string | null) => usePoll<MockupItem[]>(workspaceId ? `/workspaces/${workspaceId}/mockups?archivados` : null, 15_000);
export const useMockupInfo = (mockupId: string | null) => usePoll<MockupInfo>(mockupId ? `/mockups/${mockupId}/info` : null, 1500);
export const useSkills = () => usePoll<Skill[]>("/agents/skills", 300_000);
export const useAgents = () => usePoll<WorkspaceAgent[]>("/agents", 300_000);
export const useDesignSystem = (workspaceId: string | null) => usePoll<{ system: WorkspaceDesignSystem | null }>(workspaceId ? `/workspaces/${workspaceId}/design-system` : null, 300_000);
export const useConfig = () => usePoll<AgentConfig>("/config", 300_000);

// The run a request started, from the server's list (live first, then recent ones).
export const useRun = (runId: string | null) => {
  const { data } = usePoll<{ live: Run[]; recent: Run[] }>(runId ? "/runs?recent=40" : null, 2000);
  return runId && data ? (data.live.find((run) => run.runId === runId) ?? data.recent.find((run) => run.runId === runId)) : undefined;
};

export const runMockupAction = (workspaceId: string, body: { action: "edit" | "implement" | "vary" | "new"; mockupId?: string; change?: string; variant?: string; notes?: Omit<MockupNote, "id">[]; request?: string; model?: string; effort?: string; mode?: string; images?: ImagePayload[] }) =>
  api<Run>(`/workspaces/${workspaceId}/mockups/run`, { method: "POST", body });

// The server's runs, live and recent (the left column follows the one a mockup action started).
export const useRunsList = () => usePoll<{ live: Run[]; recent: Run[] }>("/runs?recent=40", 2000);

export const restoreVersion = (mockupId: string, version: number) => api<MockupInfo>(`/mockups/${mockupId}/restore`, { method: "POST", body: { version } });

export const pageUrl = (mockupId: string, version: number | null, stamp: number) => (version ? `/api/mockups/${mockupId}/version/${version}` : `/api/mockups/${mockupId}?t=${Math.round(stamp)}`);

// Where a run's session opens: Workspaces itself.
export const WORKSPACES_URL = "http://localhost:5180";
export const sessionUrl = (run: Run) => (run.sessionId ? `${WORKSPACES_URL}/w/${run.workspaceId}/s/${run.sessionId}` : `${WORKSPACES_URL}/w/${run.workspaceId}`);

export const buildDesignSystem = (workspaceId: string) => api<{ system: WorkspaceDesignSystem }>(`/workspaces/${workspaceId}/design-system`, { method: "POST" });
export const assistMockup = (workspaceId: string, idea: string, from?: { sessionId?: string; page?: string }) =>
  api<MockupAssist>(`/workspaces/${workspaceId}/mockups/assist`, { method: "POST", body: { idea, ...from } });

export interface WorkspaceSession {
  sessionId: string;
  title?: string;
  lastModified?: number;
}

export const useSessions = (workspaceId: string | null) => usePoll<WorkspaceSession[]>(workspaceId ? `/workspaces/${workspaceId}/sessions` : null, 30_000);

// A message to a Workspaces session (an existing one, or a new one when sessionId is null), like typing it there.
export const sendToSession = (workspaceId: string, body: { text: string; sessionId: string | null; model?: string; effort?: string; mode?: string }) => api<Run>(`/workspaces/${workspaceId}/messages`, { method: "POST", body });

export const setMockupArchived = (mockupId: string, archived: boolean) => api<{ id: string; archived: boolean }>(`/mockups/${mockupId}/archive`, { method: "POST", body: { archived } });
export const deleteMockupForever = (mockupId: string) => api<{ id: string; deleted: boolean }>(`/mockups/${mockupId}`, { method: "DELETE" });

// Files a mockup under a workspace (the same PATCH Workspaces uses to sort them).
export const fileMockup = (mockupId: string, workspaceId: string) => api<{ changed: string[] }>("/mockups", { method: "PATCH", body: { ids: [mockupId], workspaceId } });
