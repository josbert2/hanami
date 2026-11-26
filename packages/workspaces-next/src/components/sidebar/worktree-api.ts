import { queryOptions } from "@tanstack/react-query";
import { apiRequest } from "@/api/client";
import type { Workspace } from "@/api/types";

// Worktrees como Orca (server.mjs → /worktrees y /worktree): cada uno es un workspace hijo con su carpeta y su rama.

export interface WorktreeStatus {
  branch: string;
  base: string;
  ahead: number;
  behind: number;
  added: number;
  removed: number;
  dirty: boolean;
  hasBase: boolean;
}

const STATUS_REFRESH_MS = 20_000;

export const worktreeStatusQuery = (workspaceId: string) =>
  queryOptions({
    queryKey: ["worktree", workspaceId],
    queryFn: ({ signal }) => apiRequest<WorktreeStatus>(`/workspaces/${workspaceId}/worktree`, { signal }),
    staleTime: STATUS_REFRESH_MS / 2,
    refetchInterval: STATUS_REFRESH_MS,
    retry: false,
  });

export const createWorktreeWorkspace = (parentId: string, body: { branch: string; from: string; prompt: string }) =>
  apiRequest<{ workspace: Workspace; run: { id: string } | null }>(`/workspaces/${parentId}/worktrees`, { method: "POST", body });

export const mergeWorktree = (workspaceId: string) => apiRequest<{ output: string }>(`/workspaces/${workspaceId}/worktree/merge`, { method: "POST" });

export const openWorktreePr = (workspaceId: string) => apiRequest<{ url: string; existing?: boolean }>(`/workspaces/${workspaceId}/worktree/pr`, { method: "POST" });

export const removeWorktree = (workspaceId: string, force: boolean) => apiRequest<{ branchDeleted: boolean }>(`/workspaces/${workspaceId}/worktree${force ? "?force=1" : ""}`, { method: "DELETE" });
