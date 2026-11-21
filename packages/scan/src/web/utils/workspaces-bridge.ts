import { signal } from "@preact/signals";
import { WORKSPACES_POLL_MS, WORKSPACES_REQUEST_TIMEOUT_MS, WORKSPACES_UI_URL, WORKSPACES_URL } from "~web/constants";
import { readSavedDestination } from "~web/views/toolbar/agentation-send-bar";

export interface WorkspaceLensQuestion {
  question: string;
  header?: string;
  options?: Array<{ label: string; description?: string }>;
}

export interface WorkspaceLensPermission {
  id: string;
  toolName: string;
  summary: string;
  questions?: Array<WorkspaceLensQuestion>;
  canAlwaysAllow: boolean;
}

export interface WorkspaceLensRun {
  runId: string;
  sessionId?: string | null;
  state: "working" | "approval" | "finished" | "error" | "idle";
  activity: string;
  title: string;
  startedAt: number;
}

export interface WorkspaceLensLastRun {
  runId: string;
  sessionId?: string | null;
  state: "finished" | "error" | "idle";
  title: string;
  endedAt: number;
  files: number;
  add: number;
  del: number;
  errorText: string | null;
}

export interface WorkspaceLensState {
  connected: boolean;
  workspace: {
    id: string;
    name: string;
    agentName: string;
    color: string;
    mochiColor: string | null;
    mochiEmote: string | null;
  } | null;
  run?: WorkspaceLensRun | null;
  lastRun?: WorkspaceLensLastRun | null;
  permissions?: Array<WorkspaceLensPermission>;
  pedidos?: { pending: number; working: number };
  // Workspaces → Ajustes → Mochi → Avisos de la isla en compacto.
  islandCompact?: boolean;
  // Workspaces → the header switch: highlight re-renders on this workspace's pages.
  scan?: boolean;
}

export const signalWorkspaceLens = /* @__PURE__ */ signal<WorkspaceLensState | null>(null);
export const signalIsWorkspacesUnreachable = /* @__PURE__ */ signal(false);

// El equipo de la sesión abierta del workspace (la Oficina de Workspaces), como lo da /api/lens/destinations.
export interface WorkspaceTeamAgent {
  number: number;
  label: string;
  state: "free" | "working";
  /** Un sprite clásico (número) o un personaje de Gather ("avatars/…"). */
  who?: number | string;
}
export const signalWorkspaceTeam = /* @__PURE__ */ signal<Array<WorkspaceTeamAgent>>([]);
let isTeamLoading = false;

// Se pide en el mismo sondeo que el estado, solo si la página tiene workspace y sin encimar pedidos.
const refreshWorkspaceTeam = async (workspaceId: string | null) => {
  if (!workspaceId) {
    if (signalWorkspaceTeam.peek().length) signalWorkspaceTeam.value = [];
    return;
  }
  if (isTeamLoading) return;
  isTeamLoading = true;
  try {
    const query = new URLSearchParams({ origin: window.location.origin, agent: readSavedDestination(), workspace: workspaceId });
    const response = await fetch(`${WORKSPACES_URL}/api/lens/destinations?${query}`, {
      signal: AbortSignal.timeout(WORKSPACES_REQUEST_TIMEOUT_MS),
    });
    if (!response.ok) throw new Error(`Workspaces ${response.status}`);
    const destinations: { chosenId?: string | null; team?: Array<WorkspaceTeamAgent> } = await response.json();
    const team = destinations.chosenId === workspaceId ? (destinations.team ?? []) : [];
    // Mismo equipo, misma referencia: la isla no se vuelve a pintar por nada.
    if (JSON.stringify(team) !== JSON.stringify(signalWorkspaceTeam.peek())) signalWorkspaceTeam.value = team;
  } catch {
    if (signalWorkspaceTeam.peek().length) signalWorkspaceTeam.value = [];
  } finally {
    isTeamLoading = false;
  }
};

const fetchWorkspaceLens = async (): Promise<WorkspaceLensState> => {
  const query = new URLSearchParams({ agent: readSavedDestination(), origin: window.location.origin });
  const response = await fetch(`${WORKSPACES_URL}/api/lens/state?${query}`, {
    signal: AbortSignal.timeout(WORKSPACES_REQUEST_TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`Workspaces ${response.status}`);
  return response.json();
};

export const refreshWorkspaceLens = async () => {
  try {
    const lens = await fetchWorkspaceLens();
    signalWorkspaceLens.value = lens;
    signalIsWorkspacesUnreachable.value = false;
    void refreshWorkspaceTeam(lens.workspace?.id ?? null);
  } catch {
    signalWorkspaceLens.value = null;
    signalIsWorkspacesUnreachable.value = true;
    void refreshWorkspaceTeam(null);
  }
};

export const answerWorkspacePermission = async (
  permissionId: string,
  choice: "allow" | "always" | "deny" | "answer",
  answers?: Record<string, string>,
) => {
  await fetch(`${WORKSPACES_URL}/api/lens/permissions/${encodeURIComponent(permissionId)}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ choice, answers, agent: readSavedDestination() }),
    signal: AbortSignal.timeout(WORKSPACES_REQUEST_TIMEOUT_MS),
  });
  await refreshWorkspaceLens();
};

// Opens Workspaces Next on this page's workspace and, when there is one, on the session that is (or was) running.
export const openInWorkspaces = () => {
  const lens = signalWorkspaceLens.value;
  const params = new URLSearchParams();
  if (lens?.workspace?.id) params.set("workspace", lens.workspace.id);
  const sessionId = lens?.run?.sessionId ?? lens?.lastRun?.sessionId;
  if (lens?.workspace?.id && sessionId) params.set("session", sessionId);
  const query = params.toString();
  window.open(query ? `${WORKSPACES_UI_URL}/?${query}` : WORKSPACES_UI_URL, "lens-workspaces");
};

export const startWorkspacesPolling = () => {
  void refreshWorkspaceLens();
  const pollIntervalId = window.setInterval(() => {
    if (!document.hidden) void refreshWorkspaceLens();
  }, WORKSPACES_POLL_MS);
  return () => window.clearInterval(pollIntervalId);
};
