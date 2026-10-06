import { queryOptions } from "@tanstack/react-query";
import { apiRequest } from "@/api/client";
import { SYNC_POLL_MS, SYNC_RECHECK_MS } from "./sync-dot-constants";
import type { RemoteStatus } from "./sync-dot-types";

// A recheck asks the server to fetch from the remote again instead of answering from its cache.
const freshRequests = new Set<string>();

export const markRemoteFresh = (workspaceId: string) => freshRequests.add(workspaceId);

export const remoteQuery = (workspaceId: string) =>
  queryOptions({
    queryKey: ["workspaces", workspaceId, "remote"],
    queryFn: ({ signal }) => apiRequest<RemoteStatus>(`/workspaces/${workspaceId}/remote${freshRequests.delete(workspaceId) ? "?fresh" : ""}`, { signal }),
    staleTime: SYNC_RECHECK_MS,
    refetchInterval: SYNC_POLL_MS,
    retry: false,
  });

export const pullRemote = (workspaceId: string) =>
  fetch(`/api/workspaces/${workspaceId}/remote/pull`, { method: "POST" })
    .then((response) => response.json())
    .catch((error: unknown) => ({ ok: false, output: error instanceof Error ? error.message : "" }));

export const pushBranch = (workspaceId: string) =>
  apiRequest<unknown>(`/workspaces/${workspaceId}/publish/push`, { method: "POST", body: {} }).then(
    () => ({ ok: true }),
    (error: unknown) => ({ ok: false, output: error instanceof Error ? error.message : "" }),
  );
