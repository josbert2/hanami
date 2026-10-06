import { queryOptions } from "@tanstack/react-query";
import { apiRequest } from "@/api/client";
import { useSidePanelStore } from "./side-panel-store";
import type {
  DiffResponse,
  FileContents,
  FolderListing,
  GithubResponse,
  HistoryResponse,
  Mockup,
  PublishStatus,
  ReviewComment,
  TerminalsResponse,
} from "./side-panel-types";

const ALWAYS_FRESH = { staleTime: 0, refetchOnWindowFocus: false } as const;

export const terminalsQuery = (workspaceId: string) =>
  queryOptions({
    queryKey: ["side-panel", workspaceId, "terminals"],
    queryFn: async ({ signal }) => {
      const data = await apiRequest<TerminalsResponse>(`/workspaces/${workspaceId}/terminals`, {
        signal,
      }).catch((): TerminalsResponse => ({ terminals: [], suggestions: [] }));
      useSidePanelStore.getState().receiveTerminals(workspaceId, data.terminals, data.suggestions);
      return data;
    },
    ...ALWAYS_FRESH,
  });

export const folderQuery = (workspaceId: string, path: string) =>
  queryOptions({
    queryKey: ["side-panel", workspaceId, "files", path],
    queryFn: ({ signal }) =>
      apiRequest<FolderListing>(
        `/workspaces/${workspaceId}/files?path=${encodeURIComponent(path)}`,
        { signal },
      ),
    ...ALWAYS_FRESH,
  });

export const fileQuery = (workspaceId: string, path: string) =>
  queryOptions({
    queryKey: ["side-panel", workspaceId, "file", path],
    queryFn: ({ signal }) =>
      apiRequest<FileContents>(
        `/workspaces/${workspaceId}/files?read=1&path=${encodeURIComponent(path)}`,
        { signal },
      ).catch((error: Error): FileContents => ({ text: error.message })),
    ...ALWAYS_FRESH,
  });

export const diffQuery = (workspaceId: string) =>
  queryOptions({
    queryKey: ["side-panel", workspaceId, "diff"],
    queryFn: ({ signal }) =>
      apiRequest<DiffResponse>(`/workspaces/${workspaceId}/diff`, { signal }).catch(
        (): DiffResponse => ({ files: [], error: "No se pudo leer el diff" }),
      ),
    ...ALWAYS_FRESH,
  });

export const githubSurfaceQuery = (workspaceId: string) =>
  queryOptions({
    queryKey: ["side-panel", workspaceId, "github"],
    queryFn: ({ signal }) =>
      apiRequest<GithubResponse>(`/workspaces/${workspaceId}/github?fresh=1`, { signal }).catch(
        (): GithubResponse => ({ available: false }),
      ),
    ...ALWAYS_FRESH,
  });

export const publishQuery = (workspaceId: string) =>
  queryOptions({
    queryKey: ["side-panel", workspaceId, "publish"],
    queryFn: ({ signal }) =>
      apiRequest<PublishStatus | null>(`/workspaces/${workspaceId}/publish`, { signal }).catch(
        () => null,
      ),
    ...ALWAYS_FRESH,
  });

export const reviewCommentsQuery = (workspaceId: string, prNumber: number) =>
  queryOptions({
    queryKey: ["side-panel", workspaceId, "publish", "comments", prNumber],
    queryFn: ({ signal }) =>
      apiRequest<ReviewComment[]>(`/workspaces/${workspaceId}/publish/comments?pr=${prNumber}`, {
        signal,
      }).catch((): ReviewComment[] => []),
    ...ALWAYS_FRESH,
  });

export const mockupsQuery = (workspaceId: string) =>
  queryOptions({
    queryKey: ["side-panel", workspaceId, "mockups"],
    queryFn: ({ signal }) =>
      apiRequest<Mockup[]>(`/workspaces/${workspaceId}/mockups`, { signal }).catch(
        (): Mockup[] => [],
      ),
    ...ALWAYS_FRESH,
  });

export const historyQuery = (workspaceId: string) =>
  queryOptions({
    queryKey: ["side-panel", workspaceId, "history"],
    queryFn: ({ signal }) =>
      apiRequest<HistoryResponse>(`/workspaces/${workspaceId}/history`, { signal }).catch(
        (): HistoryResponse => ({ runs: [], commits: [] }),
      ),
    ...ALWAYS_FRESH,
  });
