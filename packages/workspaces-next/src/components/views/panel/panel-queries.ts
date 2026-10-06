import { queryOptions } from "@tanstack/react-query";
import { apiRequest } from "@/api/client";
import { sendJson } from "@/components/sidebar/sidebar-api";
import type { RecentRun } from "./panel-types";
import { sinceForPeriod } from "./utils/since-for-period";

export const recentRunsQueryKey = ["runs", "recent"] as const;

export const recentRunsQuery = (periodDays: number) =>
  queryOptions({
    queryKey: [...recentRunsQueryKey, periodDays],
    queryFn: ({ signal }) =>
      apiRequest<{ recent?: RecentRun[] }>(`/runs?since=${sinceForPeriod(periodDays)}`, { signal })
        .then((data) => data.recent ?? [])
        .catch((): RecentRun[] => []),
    staleTime: 0,
  });

export const stopRun = (runId: string) => sendJson<unknown>(`/runs/${runId}/stop`, "POST").catch(() => {});
export const allowPermission = (permissionId: string) => sendJson<unknown>(`/permissions/${permissionId}`, "POST", { choice: "allow" }).catch(() => {});
