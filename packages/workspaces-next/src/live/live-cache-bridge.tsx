import { useQueryClient } from "@tanstack/react-query";
import { syncStatusQuery } from "@/api/queries";
import type { SyncStatus } from "@/api/types";
import { useLiveEvent } from "./use-live-event";

const isSyncStatus = (value: unknown): value is SyncStatus => typeof value === "object" && value !== null && "configured" in value;

// Live events that update data the app already holds, so nothing has to refetch.
export const LiveCacheBridge = () => {
  const queryClient = useQueryClient();
  useLiveEvent("sync", (event) => {
    if (isSyncStatus(event.status)) queryClient.setQueryData(syncStatusQuery.queryKey, event.status);
  });
  return null;
};
