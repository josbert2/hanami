import { queryOptions } from "@tanstack/react-query";
import { apiRequest } from "@/api/client";
import { isLiteMode } from "@/utils/lite-mode";
import { SYNC_LITE_POLL_MS, SYNC_POLL_MS, SYNC_RECHECK_MS } from "./sync-dot-constants";
import type { RemoteStatus } from "./sync-dot-types";

// A recheck asks the server to fetch from the remote again instead of answering from its cache.
const freshRequests = new Set<string>();

export const markRemoteFresh = (workspaceId: string) => freshRequests.add(workspaceId);

export const remoteQuery = (workspaceId: string) =>
  queryOptions({
    queryKey: ["workspaces", workspaceId, "remote"],
    queryFn: ({ signal }) => apiRequest<RemoteStatus>(`/workspaces/${workspaceId}/remote${freshRequests.delete(workspaceId) ? "?fresh" : ""}`, { signal }),
    staleTime: SYNC_RECHECK_MS,
    refetchInterval: () => (isLiteMode() ? SYNC_LITE_POLL_MS : SYNC_POLL_MS),
    retry: false,
  });

export interface GitActionResult {
  ok: boolean;
  output?: string;
  remote?: RemoteStatus;
}

// fetch, not apiRequest: a refused pull answers 409 with git's own output, which is what the notice shows.
export const pullRemote = (workspaceId: string): Promise<GitActionResult> =>
  fetch(`/api/workspaces/${workspaceId}/remote/pull`, { method: "POST" })
    .then((response): Promise<GitActionResult> => response.json())
    .catch((error: unknown) => ({ ok: false, output: error instanceof Error ? error.message : "" }));

export const pushBranch = (workspaceId: string): Promise<GitActionResult> =>
  apiRequest<unknown>(`/workspaces/${workspaceId}/publish/push`, { method: "POST", body: {} }).then(
    () => ({ ok: true }),
    (error: unknown) => ({ ok: false, output: error instanceof Error ? error.message : "" }),
  );
