import { queryOptions } from "@tanstack/react-query";
import { apiRequest } from "@/api/client";
import type { Checkpoint, EmptySuggestion, GithubSummary, LibraryAgent, ThreadItem } from "./thread-types";
import { useThreadStore } from "./thread-store";

export const sessionItemsQuery = (workspaceId: string, sessionId: string, isFull = false) =>
  queryOptions({
    queryKey: ["workspaces", workspaceId, "sessions", sessionId, "items", isFull ? "all" : "recent"],
    queryFn: async ({ signal }) => {
      const items = await apiRequest<ThreadItem[]>(`/workspaces/${workspaceId}/sessions/${sessionId}${isFull ? "?all=1" : ""}`, { signal }).catch(() => []);
      useThreadStore.getState().receiveSession(sessionId, items, { replace: isFull });
      return items;
    },
    staleTime: Infinity,
  });

export const checkpointsQuery = (workspaceId: string) =>
  queryOptions({
    queryKey: ["workspaces", workspaceId, "checkpoints"],
    queryFn: async ({ signal }) => {
      const checkpoints = await apiRequest<Checkpoint[]>(`/workspaces/${workspaceId}/checkpoints`, { signal }).catch(() => []);
      useThreadStore.getState().receiveCheckpoints(workspaceId, checkpoints);
      return checkpoints;
    },
  });

export const suggestionsQuery = queryOptions({
  queryKey: ["suggestions"],
  queryFn: ({ signal }) => apiRequest<EmptySuggestion[]>("/suggestions", { signal }).catch(() => []),
});

export const agentsQuery = queryOptions({
  queryKey: ["agents"],
  queryFn: ({ signal }) => apiRequest<LibraryAgent[]>("/agents", { signal }).catch(() => []),
});

export const answerPermission = (permissionId: string, body: { choice: string; answers?: Record<string, string> }) => apiRequest(`/permissions/${permissionId}`, { method: "POST", body }).catch(() => {});

export const githubQuery = (workspaceId: string) =>
  queryOptions({
    queryKey: ["workspaces", workspaceId, "github"],
    queryFn: ({ signal }) => apiRequest<GithubSummary>(`/workspaces/${workspaceId}/github`, { signal }).catch((): GithubSummary => ({ available: false })),
  });
