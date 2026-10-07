import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { SummaryBoard } from "./summary-board";
import { SummaryCode } from "./summary-code";
import { SummaryError } from "./summary-error";
import { SummaryFinished } from "./summary-finished";
import { SummaryHalfway } from "./summary-halfway";
import { SummaryHeader } from "./summary-header";
import { SummaryKpis } from "./summary-kpis";
import { SummaryNext } from "./summary-next";
import { SummaryPet } from "./summary-pet";
import { summaryQuery } from "./summary-queries";
import { SummarySkeleton } from "./summary-skeleton";
import { useSummaryStore } from "./summary-store";
import { useMarkSummarySeen } from "./use-mark-summary-seen";
import { useSummaryActions } from "./use-summary-actions";
import { useSummaryLiveReload } from "./use-summary-live-reload";
import { summarySince } from "./utils/summary-since";

// Resumen del día: what moved in every workspace since a moment (today, or the last time you opened this), read top to
// bottom: what comes next, four numbers, then the fixed sections.
export const SummaryView = () => {
  const period = useSummaryStore((store) => store.period);
  const setPeriod = useSummaryStore((store) => store.setPeriod);
  const [previousSeenAt, setPreviousSeenAt] = useState<number | null>(null);
  const since = summarySince(period, previousSeenAt);
  const summary = useQuery(summaryQuery(since));
  const actions = useSummaryActions();
  useMarkSummarySeen({ summary: summary.data, isFetchedAfterMount: summary.isFetchedAfterMount, since, onSeen: setPreviousSeenAt });
  useSummaryLiveReload();
  const data = summary.data;

  return (
    <section className="summary" id="summary" aria-label="Resumen del día">
      <div className="summary-inner">
        <SummaryHeader summary={data} period={period} isError={!data && summary.isError} onPeriodChange={setPeriod} />
        {data ? (
          <>
            <SummaryNext summary={data} actions={actions} />
            <SummaryKpis summary={data} period={period} />
            <div className="summary-cols">
              <div className="summary-col">
                <SummaryFinished summary={data} period={period} actions={actions} />
                <SummaryCode summary={data} period={period} />
              </div>
              <div className="summary-col">
                <SummaryPet />
                <SummaryHalfway summary={data} actions={actions} />
                <SummaryBoard summary={data} actions={actions} />
              </div>
            </div>
          </>
        ) : summary.isError ? (
          <SummaryError message={summary.error.message} isRetrying={summary.isFetching} onRetry={() => void summary.refetch()} />
        ) : (
          <SummarySkeleton />
        )}
      </div>
    </section>
  );
};
