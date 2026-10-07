import { Mochi } from "@/components/mochi/mochi";
import { SUMMARY_MOCHI_RESOLUTION_PX, SUMMARY_MOCHI_SIZE_PX, SUMMARY_PERIODS } from "./summary-constants";
import type { DaySummary, SummaryPeriod } from "./summary-types";
import { capitalize } from "./utils/capitalize";
import { countLabel } from "./utils/count-label";
import { greeting } from "./utils/greeting";
import { isQuietSummary } from "./utils/is-quiet-summary";
import { sinceLabel } from "./utils/since-label";

interface SummaryHeaderProps {
  summary: DaySummary | undefined;
  period: SummaryPeriod;
  isError: boolean;
  onPeriodChange: (period: SummaryPeriod) => void;
}

const headline = (summary: DaySummary, period: SummaryPeriod) => {
  if (!isQuietSummary(summary)) return `${greeting()}. Esto pasó desde ${sinceLabel(summary.since)}`;
  return period === "today" ? `${greeting()}. Hoy todavía no pasó nada` : `${greeting()}. Nada nuevo desde ${sinceLabel(summary.since)}`;
};

const subline = ({ workspaces, totals }: DaySummary) => {
  const activeCount = workspaces.filter((workspace) => workspace.runs.length || workspace.stopped.length || workspace.live.length || workspace.waiting.length || workspace.git?.commits.length).length;
  return [
    capitalize(new Date().toLocaleDateString("es", { weekday: "long", day: "numeric", month: "long" })),
    activeCount ? countLabel(activeCount, "workspace con actividad", "workspaces con actividad") : "sin actividad",
    totals.live ? countLabel(totals.live, "corrida en curso", "corridas en curso") : "nada en curso",
  ].join(" · ");
};

const mochiStateFor = (summary: DaySummary | undefined, isError: boolean) => {
  if (isError) return "error";
  if (summary && isQuietSummary(summary)) return "sleeping";
  return "idle";
};

export const SummaryHeader = ({ summary, period, isError, onPeriodChange }: SummaryHeaderProps) => (
  <header className="summary-head">
    <div className="summary-hello">
      <Mochi state={mochiStateFor(summary, isError)} sizePx={SUMMARY_MOCHI_SIZE_PX} resolutionPx={SUMMARY_MOCHI_RESOLUTION_PX} />
      {summary ? (
        <div className="summary-hello-text">
          <h1>{headline(summary, period)}</h1>
          <p>{subline(summary)}</p>
        </div>
      ) : isError ? (
        <div className="summary-hello-text">
          <h1>{greeting()}</h1>
          <p>Resumen del día</p>
        </div>
      ) : (
        <div className="summary-hello-text is-loading" aria-hidden="true">
          <i className="summary-sk is-heading"></i>
          <i className="summary-sk is-subheading"></i>
        </div>
      )}
    </div>
    <div className="period-tabs" role="tablist" aria-label="Período del resumen">
      {SUMMARY_PERIODS.map((option) => (
        <button key={option.id} type="button" role="tab" aria-selected={option.id === period} onClick={() => onPeriodChange(option.id)}>
          {option.label}
        </button>
      ))}
    </div>
  </header>
);
