import { queryOptions, useQuery } from "@tanstack/react-query";
import { apiRequest } from "@/api/client";
import { COST_DECIMALS, MONTH_DAY_START, PERCENT, USAGE_DAYS, WEEK_DAYS } from "./usage-constants";
import type { UsageDay, UsageReport, UsageTotals } from "./usage-types";
import { formatTokens } from "./utils/format-tokens";
import { isoDayAgo } from "./utils/iso-day-ago";
import { sumDays } from "./utils/sum-days";
import { totalTokens } from "./utils/total-tokens";

const usageQuery = queryOptions({
  queryKey: ["usage"],
  queryFn: ({ signal }) => apiRequest<UsageReport>("/usage", { signal }),
  staleTime: 0,
  retry: false,
});

const daySeries = (days: UsageDay[]) =>
  Array.from({ length: USAGE_DAYS }, (_, index): UsageDay => {
    const day = isoDayAgo(USAGE_DAYS - 1 - index);
    return days.find((entry) => entry.day === day) ?? { day, input: 0, output: 0, cacheRead: 0, cacheWrite: 0 };
  });

const UsageBody = ({ usage }: { usage: UsageReport }) => {
  const today = isoDayAgo(0);
  const sumSince = (days: number) => sumDays(usage.days.filter((day) => day.day >= isoDayAgo(days - 1)));
  const tiles: [string, UsageTotals][] = [
    ["Hoy", sumDays(usage.days.filter((day) => day.day === today))],
    ["7 días", sumSince(WEEK_DAYS)],
    ["30 días", sumSince(USAGE_DAYS)],
  ];
  const series = daySeries(usage.days);
  const peak = Math.max(1, ...series.map(totalTokens));
  const outputPeak = Math.max(1, ...usage.models.map((model) => model.output));

  return (
    <>
      <div className="usage-tiles">
        {tiles.map(([label, totals]) => (
          <div className="usage-tile" key={label}>
            <span>{label}</span>
            <b>{formatTokens(totals.all)}</b>
            <small>{`${formatTokens(totals.output)} escritos por Claude`}</small>
          </div>
        ))}
        <div className="usage-tile">
          <span>Costo en Workspaces · 30 días</span>
          <b>{`US$${usage.runs.costUsd.toFixed(COST_DECIMALS)}`}</b>
          <small>{`${usage.runs.withCost} de ${usage.runs.count} corridas con costo`}</small>
        </div>
      </div>
      <div className="usage-chart" role="img" aria-label="Tokens por día, últimos 30 días">
        {series.map((day) => {
          const total = totalTokens(day);
          return (
            <span
              key={day.day}
              className="usage-bar"
              style={{ "--h": `${(total / peak) * PERCENT}%`, "--o": `${total ? (day.output / total) * PERCENT : 0}%` }}
              data-tip={`${day.day.slice(MONTH_DAY_START).replace("-", "/")} · ${formatTokens(total)} tokens`}
            >
              <i></i>
            </span>
          );
        })}
      </div>
      <div className="usage-legend">
        <span>
          <i className="is-all"></i>Leídos (contexto y caché)
        </span>
        <span>
          <i className="is-out"></i>Escritos
        </span>
      </div>
      <div className="usage-lists">
        <div>
          <h3>Por modelo</h3>
          {usage.models.length ? (
            usage.models.map((model) => (
              <div className="usage-row" key={model.model}>
                <span>{model.model}</span>
                <span className="usage-meter">
                  <i style={{ width: `${(model.output / outputPeak) * PERCENT}%` }}></i>
                </span>
                <b>{formatTokens(model.output)}</b>
              </div>
            ))
          ) : (
            <p className="settings-hint">Sin datos todavía.</p>
          )}
        </div>
        <div>
          <h3>Por workspace</h3>
          {usage.workspaces.map((workspace) => (
            <div className="usage-row" key={workspace.workspaceId}>
              <span>
                <i className="usage-dot" style={{ background: workspace.color }}></i>
                {workspace.name}
              </span>
              <b>{formatTokens(totalTokens(workspace))}</b>
              <small>{workspace.costUsd ? `US$${workspace.costUsd.toFixed(COST_DECIMALS)}` : ""}</small>
            </div>
          ))}
        </div>
      </div>
      <p className="settings-hint usage-note">Los tokens salen de todos tus transcripts de Claude Code en estos proyectos (también los de la terminal). El costo es el que informa Claude solo para lo que corriste desde Workspaces.</p>
    </>
  );
};

// Uso (after T3 Code): tokens per day and model from your transcripts, and what Workspaces runs cost.
export const UsageCard = () => {
  const usage = useQuery({ ...usageQuery, refetchOnMount: "always" });
  return (
    <div className="settings-card usage-card" id="settings-usage">
      {usage.data ? <UsageBody usage={usage.data} /> : <div className="usage-loading">{usage.isError ? "No pude leer el uso." : "Leyendo tus transcripts…"}</div>}
    </div>
  );
};
