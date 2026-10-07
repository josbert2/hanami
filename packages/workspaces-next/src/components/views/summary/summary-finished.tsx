import { useState } from "react";
import { SummaryCard } from "./summary-card";
import { SUMMARY_RUNS_PER_WORKSPACE } from "./summary-constants";
import { DoneIcon } from "./summary-icons";
import type { DaySummary, SummaryActions, SummaryPeriod, SummaryWorkspace } from "./summary-types";
import { clockLabel } from "./utils/clock-label";
import { countLabel } from "./utils/count-label";
import { formatUsd } from "./utils/format-usd";
import { runDetail } from "./utils/run-detail";

interface FinishedGroupProps {
  workspace: SummaryWorkspace;
  actions: SummaryActions;
}

interface SummaryFinishedProps {
  summary: DaySummary;
  period: SummaryPeriod;
  actions: SummaryActions;
}

const FinishedGroup = ({ workspace, actions }: FinishedGroupProps) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const runs = [...workspace.runs].sort((first, second) => second.endedAt - first.endedAt);
  const shownRuns = isExpanded ? runs : runs.slice(0, SUMMARY_RUNS_PER_WORKSPACE);
  const hiddenCount = runs.length - shownRuns.length;
  return (
    <>
      <div className="summary-group">
        <i className="summary-dot" style={{ "--dot": workspace.color }}></i>
        {workspace.name}
        <span className="summary-count">
          {countLabel(runs.length, "corrida", "corridas")}
          {workspace.costUsd ? ` · ${formatUsd(workspace.costUsd)}` : ""}
        </span>
      </div>
      <ul className="summary-rows">
        {shownRuns.map((run) => (
          <li key={run.runId}>
            <button type="button" className="summary-row" onClick={() => actions.openSession(workspace.workspaceId, run.sessionId)}>
              <span className="summary-time">{clockLabel(run.endedAt)}</span>
              <span className="summary-row-text">
                <b>{run.title}</b>
                <em>{runDetail(run)}</em>
              </span>
            </button>
          </li>
        ))}
        {hiddenCount > 0 ? (
          <li className="summary-more">
            <span className="summary-time"></span>
            <span className="summary-row-text">{`${countLabel(hiddenCount, "corrida más", "corridas más")} en ${workspace.name}`}</span>
            <button type="button" className="summary-link" onClick={() => setIsExpanded(true)}>
              Ver todas
            </button>
          </li>
        ) : null}
      </ul>
    </>
  );
};

export const SummaryFinished = ({ summary, period, actions }: SummaryFinishedProps) => {
  const groups = summary.workspaces.filter((workspace) => workspace.runs.length).sort((first, second) => second.runs.length - first.runs.length);
  return (
    <SummaryCard icon={<DoneIcon />} title="Terminado" aside={<span className="summary-count">{countLabel(summary.totals.runs, "corrida", "corridas")}</span>}>
      {groups.length ? (
        groups.map((workspace) => <FinishedGroup key={workspace.workspaceId} workspace={workspace} actions={actions} />)
      ) : (
        <ul className="summary-rows">
          <li className="summary-row is-ghost">
            <span className="summary-time">--:--</span>
            <span className="summary-row-text">
              <b>{period === "today" ? "Hoy todavía no pasó nada" : "Nada terminó desde la última vez"}</b>
              <em>Las corridas que terminen aparecen aquí con su título y lo que cambiaron.</em>
            </span>
          </li>
        </ul>
      )}
    </SummaryCard>
  );
};
