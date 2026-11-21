import { type QueryClient, queryOptions } from "@tanstack/react-query";
import { ApiError, apiRequest } from "@/api/client";
import { isLiteMode } from "@/utils/lite-mode";
import type { Checkpoint, EmptySuggestion, GithubSummary, LibraryAgent, ThreadItem } from "./thread-types";
import { saveCachedSession } from "./session-cache";
import { LITE_HISTORY_LIMIT } from "./thread-constants";
import { useThreadStore } from "./thread-store";

export const sessionItemsQuery = (workspaceId: string, sessionId: string, isFull = false) =>
  queryOptions({
    queryKey: ["workspaces", workspaceId, "sessions", sessionId, "items", isFull ? "all" : isLiteMode() ? "lite" : "recent"],
    queryFn: async ({ signal }) => {
      const range = isFull ? "?all=1" : isLiteMode() ? `?limit=${LITE_HISTORY_LIMIT}` : "";
      // Solo un chat que no existe (4xx) queda vacío. Si el servidor se está reiniciando, el error sube y se reintenta:
      // antes quedaba marcado como cargado y vacío, y los mensajes no aparecían hasta que algo lo volvía a leer.
      const items = await apiRequest<ThreadItem[]>(`/workspaces/${workspaceId}/sessions/${sessionId}${range}`, { signal }).catch((error: unknown) => {
        if (error instanceof ApiError && error.status >= 400 && error.status < 500) return [];
        throw error;
      });
      useThreadStore.getState().receiveSession(sessionId, items, { replace: isFull });
      void saveCachedSession(workspaceId, sessionId, items);
      return items;
    },
    staleTime: Infinity,
    retry: true,
    retryDelay: (attempt) => Math.min(500 * 2 ** attempt, 2000),
  });

// Reads a session's transcript ahead of opening it; one already in the store (loaded or live) is left alone.
export const prefetchSession = (queryClient: QueryClient, workspaceId: string, sessionId: string) => {
  if (useThreadStore.getState().loadedKeys[sessionId]) return;
  void queryClient.prefetchQuery(sessionItemsQuery(workspaceId, sessionId));
};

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
