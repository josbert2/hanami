import { queryOptions } from "@tanstack/react-query";
import { apiRequest } from "./client";
import type { SyncStatus } from "./types";

export const syncStatusQuery = queryOptions({
  queryKey: ["sync"],
  queryFn: ({ signal }) => apiRequest<SyncStatus>("/sync", { signal }),
});
