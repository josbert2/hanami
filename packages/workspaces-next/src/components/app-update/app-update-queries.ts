import { queryOptions } from "@tanstack/react-query";
import { apiRequest } from "@/api/client";
import type { AppUpdateStatus } from "./app-update-types";

const CHECK_EVERY_MS = 10 * 60_000;
const WHILE_UPDATING_MS = 1000;

export const appUpdateQuery = (isUpdating: boolean) =>
  queryOptions({
    queryKey: ["app-update"],
    queryFn: ({ signal }) => apiRequest<AppUpdateStatus>("/app-update", { signal }),
    // Every 10 minutes and when you come back to the window; every second while it updates (and while the server
    // restarts, when the request fails until it's back).
    refetchInterval: isUpdating ? WHILE_UPDATING_MS : CHECK_EVERY_MS,
    refetchOnWindowFocus: true,
    retry: false,
  });
