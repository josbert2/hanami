import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import { markSummarySeen, summaryQuery } from "./summary-queries";
import type { DaySummary } from "./summary-types";
import { summarySince } from "./utils/summary-since";

interface MarkSummarySeenOptions {
  summary: DaySummary | undefined;
  isFetchedAfterMount: boolean;
  since: string;
  onSeen: (previousSeenAt: number) => void;
}

// Opening the view marks the summary as seen, once per visit and only after a fresh read: that read still carries the
// previous visit's moment, which "Desde la última vez" keeps using for the rest of this visit.
export const useMarkSummarySeen = ({ summary, isFetchedAfterMount, since, onSeen }: MarkSummarySeenOptions) => {
  const queryClient = useQueryClient();
  const hasMarkedRef = useRef(false);
  useEffect(() => {
    if (hasMarkedRef.current || !summary || !isFetchedAfterMount) return;
    hasMarkedRef.current = true;
    if (since === "last-seen") queryClient.setQueryData(summaryQuery(summarySince("last-seen", summary.lastSeen)).queryKey, summary);
    onSeen(summary.lastSeen);
    void markSummarySeen();
  }, [summary, isFetchedAfterMount, since, onSeen, queryClient]);
};
