import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useCallback } from "react";
import { useShallow } from "zustand/react/shallow";
import { workspacesQuery } from "@/api/queries";
import { composerConfigQuery } from "@/components/composer/composer-queries";
import { useNow } from "@/hooks/use-now";
import { useRunsStore } from "@/live/runs-store";
import { useLiveEvent } from "@/live/use-live-event";
import { OPEN_DIFF_DELAY_MS, PANEL_PERIODS, PANEL_RELOAD_AFTER_RUN_MS, PANEL_TICK_MS, STAT_COLORS } from "./panel-constants";
import { allowPermission, recentRunsQuery, recentRunsQueryKey } from "./panel-queries";
import { stopRun } from "@/api/stop-run";
import { usePanelStore } from "./panel-store";
import type { PanelRow } from "./panel-types";
import { type WorkAction, WorkPanelRow } from "./work-panel-row";
import { panelRows } from "./utils/panel-rows";

const WorkStat = ({ label, value, color, sub }: { label: string; value: number; color: string; sub: string }) => (
  <div className="work-stat">
    <div className="work-stat-label">
      <i style={{ background: color }}></i>
      {label}
    </div>
    <div className="work-stat-value">{value}</div>
    <div className="work-stat-sub">{sub}</div>
  </div>
);

// Panel de trabajo: every run of every workspace in the period, the live ones first, with their state and actions.
export const WorkPanelView = () => {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const now = useNow(PANEL_TICK_MS);
  const { periodDays, setPeriodDays } = usePanelStore(useShallow((store) => ({ periodDays: store.periodDays, setPeriodDays: store.setPeriodDays })));
  const recent = useQuery(recentRunsQuery(periodDays)).data ?? [];
  const workspaces = useQuery(workspacesQuery).data ?? [];
  const models = useQuery(composerConfigQuery).data?.models ?? [];
  const liveRuns = useRunsStore(useShallow((store) => Object.values(store.runs)));
  const permissions = useRunsStore(useShallow((store) => Object.values(store.permissions)));
  const rows = panelRows(liveRuns, permissions, recent, now);

  useLiveEvent("run", (event) => {
    const state = typeof event.run === "object" && event.run !== null && "state" in event.run ? event.run.state : null;
    if (state === "working" || state === "approval") return;
    window.setTimeout(() => void queryClient.invalidateQueries({ queryKey: recentRunsQueryKey }), PANEL_RELOAD_AFTER_RUN_MS);
  });

  const { mutate: runWorkAction } = useMutation({
    mutationFn: ({ row, action }: { row: PanelRow; action: "stop" | "allow" }) => (action === "stop" ? stopRun(row.runId) : row.permission ? allowPermission(row.permission.id) : Promise.resolve()),
  });

  const onAction = useCallback(
    (row: PanelRow, action: WorkAction) => {
      if (action === "stop" || (action === "allow" && row.permission)) return runWorkAction({ row, action });
      const opened = row.sessionId
        ? navigate({ to: "/w/$workspaceId/s/$sessionId", params: { workspaceId: row.workspaceId, sessionId: row.sessionId } })
        : navigate({ to: "/w/$workspaceId", params: { workspaceId: row.workspaceId } });
      if (action !== "diff") return;
      // HACK: the thread renders its changes bar after the session loads; the legacy waits the same 150 ms.
      void opened.then(() => window.setTimeout(() => [...document.querySelectorAll<HTMLElement>("#messages .changes-open")].at(-1)?.click(), OPEN_DIFF_DELAY_MS));
    },
    [navigate, runWorkAction],
  );

  const count = (status: PanelRow["status"]) => rows.filter((row) => row.status === status).length;
  const workspaceById = new Map(workspaces.map((workspace) => [workspace.id, workspace]));
  const workspaceName = (workspaceId: string) => workspaceById.get(workspaceId)?.name ?? "Workspace";
  const working = rows.filter((row) => row.status === "working");
  const errors = count("error");

  return (
    <section className="work-panel" id="work-panel">
      <div className="work-panel-inner">
        <header className="work-panel-header">
          <div>
            <h1>Panel de trabajo</h1>
            <p>Todos los pedidos de todos tus workspaces</p>
          </div>
          <div className="period-tabs" id="period-tabs" role="tablist" aria-label="Periodo">
            {PANEL_PERIODS.map((period) => (
              <button key={period.days} type="button" role="tab" data-period={period.days} aria-selected={period.days === periodDays} onClick={() => setPeriodDays(period.days)}>
                {period.label}
              </button>
            ))}
          </div>
        </header>
        <div className="work-stats" id="work-stats">
          <WorkStat label="En curso" value={working.length} color={STAT_COLORS.working} sub={[...new Set(working.map((row) => workspaceName(row.workspaceId)))].join(" · ") || "nada corriendo"} />
          <WorkStat label="Esperándote" value={count("approval") + count("question")} color={STAT_COLORS.waiting} sub={`${count("approval")} permiso · ${count("question")} pregunta`} />
          <WorkStat label="Terminados" value={count("finished")} color={STAT_COLORS.finished} sub={periodDays === 1 ? "hoy" : `últimos ${periodDays} días`} />
          <WorkStat label="Con error" value={errors} color={STAT_COLORS.error} sub={errors ? "revísalos" : "ninguno"} />
        </div>
        <div className="work-table" id="work-table">
          <div className="work-row work-head">
            <span></span>
            <span>Workspace</span>
            <span>Pedido</span>
            <span>Estado</span>
            <span>Modelo</span>
            <span>Tiempo</span>
            <span>Cambios</span>
            <span></span>
          </div>
          {rows.length ? (
            rows.map((row) => (
              <WorkPanelRow key={row.runId} row={row} workspace={workspaceById.get(row.workspaceId)} modelLabel={models.find((model) => model.id === row.model)?.label ?? row.model ?? "—"} onAction={onAction} />
            ))
          ) : (
            <div className="work-empty">Todavía no hay pedidos en este periodo.</div>
          )}
        </div>
      </div>
    </section>
  );
};
