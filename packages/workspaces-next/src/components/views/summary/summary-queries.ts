import { queryOptions } from "@tanstack/react-query";
import { apiRequest } from "@/api/client";
import type { DaySummary } from "./summary-types";

export const summaryQueryKey = ["summary"] as const;

export const summaryQuery = (since: string) =>
  queryOptions({
    queryKey: [...summaryQueryKey, since],
    queryFn: ({ signal }) => apiRequest<DaySummary>(`/summary?since=${encodeURIComponent(since)}`, { signal }),
    refetchOnMount: "always",
  });

export const markSummarySeen = () => apiRequest<{ ok: boolean }>("/summary/seen", { method: "POST" }).catch(() => null);
