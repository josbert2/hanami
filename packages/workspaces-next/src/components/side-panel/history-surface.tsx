import { useQuery } from "@tanstack/react-query";
import { Fragment, useState } from "react";
import { formatWorked } from "@/components/thread/utils/format-worked";
import { formatWhen } from "@/utils/format-when";
import { SECOND_MS } from "./side-panel-constants";
import { historyQuery } from "./side-panel-queries";
import type { HistoryCommit, HistoryRun } from "./side-panel-types";
import { plural } from "./utils/plural";

type HistoryTab = "runs" | "commits";

interface HistoryEntry {
  at: number;
  run?: HistoryRun;
  commit?: HistoryCommit;
}

const dayLabel = (timestamp: number) => {
  const label = formatWhen(timestamp).replace(/\s\d{1,2}:\d{2}.*$/, "");
  return label.charAt(0).toUpperCase() + label.slice(1);
};
const clockOf = (timestamp: number) =>
  new Date(timestamp).toLocaleTimeString("es", { hour: "2-digit", minute: "2-digit" });

const RunRow = ({
  run,
  at,
  onOpenSession,
}: {
  run: HistoryRun;
  at: number;
  onOpenSession: (sessionId: string) => void;
}) => {
  const seconds =
    run.endedAt && run.startedAt
      ? Math.max(1, Math.round((run.endedAt - run.startedAt) / SECOND_MS))
      : null;
  const sessionId = run.sessionId;
  return (
    <button
      type="button"
      className="history-row"
      data-history-session={sessionId ?? undefined}
      disabled={!sessionId}
      onClick={sessionId ? () => onOpenSession(sessionId) : undefined}
    >
      <span className={`history-state is-${run.state}`}></span>
      <span className="history-main">
        <b>{run.title ?? "Sin título"}</b>
        <small>
          {clockOf(at)}
          {seconds ? ` · ${formatWorked(seconds * SECOND_MS)}` : ""}
          {run.files ? (
            <>
              {` · ${run.files} archivo${plural(run.files, "", "s")} `}
              <span className="add">+{run.add}</span> <span className="del">−{run.del}</span>
            </>
          ) : null}
          {run.costUsd ? ` · US$${run.costUsd.toFixed(2)}` : ""}
          {run.state === "error" ? " · con error" : run.state === "stopped" ? " · detenida" : ""}
        </small>
      </span>
    </button>
  );
};

// Historial (per workspace): what Claude did there, run by run, and the repo's commits, by day.
export const HistorySurface = ({
  workspaceId,
  isActive,
  onOpenSession,
}: {
  workspaceId: string | null;
  isActive: boolean;
  onOpenSession: (sessionId: string) => void;
}) => {
  const [tab, setTab] = useState<HistoryTab>("runs");
  const history = useQuery({
    ...historyQuery(workspaceId ?? ""),
    enabled: Boolean(workspaceId) && isActive,
  });
  const data = history.data;
  const entries: HistoryEntry[] = !data
    ? []
    : tab === "runs"
      ? data.runs.map((run) => ({ at: run.endedAt ?? run.startedAt ?? 0, run }))
      : data.commits.map((commit) => ({ at: commit.at, commit }));
  let lastDay = "";

  return (
    <div className="surface-history" id="surface-history">
      {workspaceId && (data || history.isFetching) ? (
        <>
          <div className="mockup-scope" role="tablist">
            <button
              type="button"
              role="tab"
              data-history-tab="runs"
              aria-selected={tab === "runs"}
              onClick={() => setTab("runs")}
            >
              Lo que hizo Claude{data ? ` · ${data.runs.length}` : ""}
            </button>
            <button
              type="button"
              role="tab"
              data-history-tab="commits"
              aria-selected={tab === "commits"}
              onClick={() => setTab("commits")}
            >
              Commits{data ? ` · ${data.commits.length}` : ""}
            </button>
          </div>
          {!data ? (
            <p className="gh-none">Cargando el historial…</p>
          ) : !entries.length ? (
            <p className="gh-none">
              {tab === "runs"
                ? "Todavía no corriste nada desde Workspaces en este proyecto."
                : "Este proyecto no tiene commits."}
            </p>
          ) : (
            <div className="history-list">
              {entries.map(({ at, run, commit }, index) => {
                const day = dayLabel(at);
                const head = day !== lastDay ? <h3 className="history-day">{day}</h3> : null;
                lastDay = day;
                return (
                  <Fragment key={run?.runId ?? commit?.sha ?? index}>
                    {head}
                    {run ? (
                      <RunRow run={run} at={at} onOpenSession={onOpenSession} />
                    ) : commit ? (
                      <div className="history-row is-commit">
                        <code>{commit.sha}</code>
                        <span className="history-main">
                          <b>{commit.subject}</b>
                          <small>
                            {commit.author} · {clockOf(at)}
                          </small>
                        </span>
                      </div>
                    ) : null}
                  </Fragment>
                );
              })}
            </div>
          )}
        </>
      ) : null}
    </div>
  );
};
