import { SUMMARY_KPI_NAMES_SHOWN } from "./summary-constants";
import type { DaySummary, SummaryPeriod, SummaryWorkspace } from "./summary-types";
import { countLabel } from "./utils/count-label";
import { formatUsd } from "./utils/format-usd";
import { listNames } from "./utils/list-names";
import { sinceLabel } from "./utils/since-label";

interface SummaryKpiProps {
  label: string;
  value: string;
  isZero: boolean;
  sub: string;
}

interface SummaryKpisProps {
  summary: DaySummary;
  period: SummaryPeriod;
}

const SummaryKpi = ({ label, value, isZero, sub }: SummaryKpiProps) => (
  <div className="summary-kpi">
    <span className="summary-kpi-label">{label}</span>
    <b className={isZero ? "summary-kpi-value is-zero" : "summary-kpi-value"}>{value}</b>
    <span className="summary-kpi-sub" title={sub}>
      {sub}
    </span>
  </div>
);

const topCounts = (workspaces: SummaryWorkspace[], countOf: (workspace: SummaryWorkspace) => number) =>
  workspaces
    .filter((workspace) => countOf(workspace) > 0)
    .sort((first, second) => countOf(second) - countOf(first))
    .slice(0, SUMMARY_KPI_NAMES_SHOWN)
    .map((workspace) => `${workspace.name} ${countOf(workspace)}`)
    .join(" · ");

export const SummaryKpis = ({ summary, period }: SummaryKpisProps) => {
  const { totals, workspaces } = summary;
  const reposWithCommits = workspaces.filter((workspace) => workspace.git?.commits.length).map((workspace) => workspace.name);
  return (
    <section className="summary-card summary-kpis" aria-label="Números del período">
      <SummaryKpi label="Corridas terminadas" value={String(totals.runs)} isZero={!totals.runs} sub={topCounts(workspaces, (workspace) => workspace.runs.length) || `Ninguna desde ${sinceLabel(summary.since)}`} />
      <SummaryKpi label="Commits" value={String(totals.commits)} isZero={!totals.commits} sub={reposWithCommits.length ? `en ${listNames(reposWithCommits.slice(0, SUMMARY_KPI_NAMES_SHOWN))}` : "Ningún repo con commits"} />
      <SummaryKpi label="Pedidos por revisar" value={String(totals.pedidosRevisar)} isZero={!totals.pedidosRevisar} sub={topCounts(workspaces, (workspace) => workspace.pedidos.revisar.length) || "Nada esperando tu revisión"} />
      <SummaryKpi
        label={period === "today" ? "Costo de hoy" : "Costo del período"}
        value={formatUsd(totals.costUsd)}
        isZero={!totals.costUsd}
        sub={totals.runs ? `en ${countLabel(totals.runs, "corrida", "corridas")}` : "Sin gasto todavía"}
      />
    </section>
  );
};
