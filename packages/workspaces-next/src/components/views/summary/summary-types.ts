export type SummaryPeriod = "today" | "last-seen";

export type SummaryNextKind = "approval" | "stopped" | "review" | "pending" | "commit";

export interface SummaryRun {
  runId: string;
  sessionId: string | null;
  title: string;
  endedAt: number;
  files: number;
  add: number;
  del: number;
  costUsd: number | null;
}

export interface SummaryStoppedRun {
  runId: string;
  sessionId: string | null;
  title: string;
  endedAt: number;
  state: string;
  error: string | null;
}

export interface SummaryLiveRun {
  runId: string;
  sessionId: string | null;
  title: string;
  state: string;
}

export interface SummaryPermission {
  id: string;
  runId: string;
  workspaceId?: string;
  sessionId?: string | null;
  toolName: string | null;
}

export interface SummaryPedido {
  id: string;
  number?: number;
  title: string;
  updatedAt?: number;
}

export interface SummaryPedidos {
  pendiente: SummaryPedido[];
  trabajando: SummaryPedido[];
  revisar: SummaryPedido[];
  listoHoy: number;
}

export interface SummaryCommit {
  sha: string;
  author: string;
  at: number;
  subject: string;
}

export interface SummaryGit {
  commits: SummaryCommit[];
  dirty: string[];
}

export interface SummaryWorkspace {
  workspaceId: string;
  name: string;
  color: string;
  runs: SummaryRun[];
  stopped: SummaryStoppedRun[];
  live: SummaryLiveRun[];
  waiting: SummaryPermission[];
  pedidos: SummaryPedidos;
  git: SummaryGit | null;
  costUsd: number;
}

export interface SummaryTotals {
  runs: number;
  stopped: number;
  live: number;
  waiting: number;
  commits: number;
  dirty: number;
  pedidosPendientes: number;
  pedidosRevisar: number;
  costUsd: number;
}

export interface SummaryNext {
  workspaceId: string;
  kind: SummaryNextKind;
  text: string;
}

export interface DaySummary {
  since: number;
  generatedAt: number;
  totals: SummaryTotals;
  next: SummaryNext | null;
  workspaces: SummaryWorkspace[];
  lastSeen: number;
}

export interface SummaryActions {
  openSession: (workspaceId: string, sessionId: string | null | undefined) => void;
  openBoard: (workspaceId: string) => void;
  openWorkspace: (workspaceId: string) => void;
}

export interface NextAction {
  label: string;
  run: () => void;
}

export interface WorkspacePedido extends SummaryPedido {
  workspaceId: string;
  workspaceName: string;
  workspaceColor: string;
}
