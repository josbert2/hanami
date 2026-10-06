import type { Permission } from "@/api/types";

export type PanelStatus = "approval" | "question" | "working" | "finished" | "error" | "idle";

export interface RecentRun {
  runId: string;
  workspaceId: string;
  sessionId: string | null;
  title?: string;
  state: string;
  model?: string;
  startedAt: number;
  endedAt: number;
  files?: number;
  add?: number;
  del?: number;
}

export interface PanelRow {
  runId: string;
  workspaceId: string;
  sessionId: string | null;
  title?: string;
  model?: string;
  status: PanelStatus;
  permission?: Permission;
  isLive: boolean;
  startedAt: number;
  duration: number;
  files?: number;
  add?: number;
  del?: number;
}
