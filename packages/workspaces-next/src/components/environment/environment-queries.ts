import { queryOptions } from "@tanstack/react-query";
import { apiRequest } from "@/api/client";
import type { BranchList, CreatedWorktree, EditorId, Environment, WorktreeSuggestion } from "./environment-types";
import { ENVIRONMENT_STALE_MS } from "./environment-constants";

// Its own key root, not under ["workspaces"]: the workspace list is invalidated often and each read runs several git
// commands.
export const environmentQuery = (workspaceId: string) =>
  queryOptions({
    queryKey: ["environment", workspaceId],
    queryFn: ({ signal }) => apiRequest<Environment>(`/workspaces/${workspaceId}/environment`, { signal }),
    staleTime: ENVIRONMENT_STALE_MS,
    retry: false,
  });

export const branchesQuery = (workspaceId: string) =>
  queryOptions({
    queryKey: ["environment", workspaceId, "branches"],
    queryFn: ({ signal }) => apiRequest<BranchList>(`/workspaces/${workspaceId}/environment/branches`, { signal }),
    staleTime: 0,
    retry: false,
  });

export const openInEditor = (workspaceId: string, editor: EditorId, path?: string) =>
  apiRequest<{ ok: true }>(`/workspaces/${workspaceId}/environment/open`, { method: "POST", body: { editor, path } });

export const checkoutBranch = (workspaceId: string, branch: string, allowDirty: boolean) =>
  apiRequest<{ branch: string; output: string }>(`/workspaces/${workspaceId}/environment/checkout`, { method: "POST", body: { branch, allowDirty } });

export const suggestWorktree = (workspaceId: string) => apiRequest<WorktreeSuggestion>(`/workspaces/${workspaceId}/environment/worktree`);

export const createWorktree = (workspaceId: string, branch: string) =>
  apiRequest<CreatedWorktree>(`/workspaces/${workspaceId}/environment/worktree`, { method: "POST", body: { branch } });
