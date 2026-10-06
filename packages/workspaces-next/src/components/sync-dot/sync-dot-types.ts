import type { Workspace } from "@/api/types";

export interface RemoteStatus {
  upstream: string | null;
  ahead: number;
  behind: number;
  incoming: { sha?: string; subject?: string; author?: string; at?: number }[];
  fetchedAt: number;
}

export interface SyncPending {
  dirty: number;
  ahead: number;
  behind: number;
  noUpstream: boolean;
}

export interface SyncRepo {
  workspace: Workspace;
  branch: string;
  remote: RemoteStatus | null;
  pending: SyncPending;
}

export type SyncDotState = "none" | "pending" | "synced";
