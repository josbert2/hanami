import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { type CSSProperties, useState } from "react";
import { workspacesQuery } from "@/api/queries";
import { useLiveEvent } from "@/live/use-live-event";
import { relativeTime } from "@/utils/relative-time";
import { WfIcon } from "./workflow-icons";
import { controlWorkflowRun, hueOf, kindOf, type WorkflowAction, type WorkflowRun, workflowRunsAllQuery } from "./workflows-api";

type Filter = "todos" | "marcha" | "listos" | "detenidos" | "error";

const FILTERS: { id: Filter; label: string; matches: (run: WorkflowRun) => boolean }[] = [
  { id: "todos", label: "Todos", matches: () => true },
  { id: "marcha", label: "En marcha", matches: (run) => ["running", "waiting", "paused"].includes(run.status) },
  { id: "listos", label: "Listos", matches: (run) => run.status === "done" },
  { id: "detenidos", label: "Detenidos", matches: (run) => run.status === "stopped" },
  { id: "error", label: "Con error", matches: (run) => run.status === "error" },
];

const STATUS: Record<WorkflowRun["status"], { label: string; tone: string }> = {
  running: { label: "Trabajando", tone: "live" },
  waiting: { label: "Te espera", tone: "warning" },
  paused: { label: "En pausa", tone: "neutral" },
  done: { label: "Listo", tone: "success" },
  stopped: { label: "Detenido", tone: "neutral" },
  error: { label: "Se cortó", tone: "danger" },
};

const duration = (ms: number) => {
  const minutes = Math.floor(ms / 60000);
  if (minutes < 1) return `${Math.max(1, Math.round(ms / 1000))} s`;
  if (minutes < 60) return `${minutes} min`;
  return `${Math.floor(minutes / 60)} h ${minutes % 60} min`;
};

// «Hoy», «Ayer» o la fecha: el historial se lee por días.
const dayOf = (timestamp: number) => {
  const date = new Date(timestamp);
  const today = new Date();
  const yesterday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1);
  if (date.toDateString() === today.toDateString()) return "Hoy";
  if (date.toDateString() === yesterday.toDateString()) return "Ayer";
  return date.toLocaleDateString("es", { weekday: "long", day: "numeric", month: "long" });
};

// Historial de corridas: lo que corrió, lo que quedó a medias y lo que se cortó, con su avance paso a paso.
export const WorkflowHistory = () => {
  const queryClient = useQueryClient();
  const runs = useQuery(workflowRunsAllQuery);
  const workspaces = useQuery(workspacesQuery).data ?? [];
  const [filter, setFilter] = useState<Filter>("todos");
  useLiveEvent("workflow", () => void queryClient.invalidateQueries({ queryKey: ["workflow-runs"] }));

  const all = [...(runs.data ?? [])].sort((first, second) => second.startedAt - first.startedAt);
  const active = FILTERS.find((candidate) => candidate.id === filter) ?? FILTERS[0];
  const shown = all.filter((run) => active?.matches(run));
  const groups = new Map<string, WorkflowRun[]>();
  for (const run of shown) groups.set(dayOf(run.startedAt), [...(groups.get(dayOf(run.startedAt)) ?? []), run]);
  const workspaceName = (id: string) => workspaces.find((workspace) => workspace.id === id)?.name ?? "Workspace";

  return (
    <div className="wk-history">
      <div className="wk-filters" role="radiogroup" aria-label="Filtrar por estado">
        {FILTERS.map((candidate) => {
          const count = all.filter(candidate.matches).length;
          return (
            <button key={candidate.id} type="button" role="radio" aria-checked={filter === candidate.id} className="wk-filter" onClick={() => setFilter(candidate.id)}>
              {candidate.label}
              <span>{count}</span>
            </button>
          );
        })}
      </div>
      {runs.isPending ? (
        <div className="wk-runs">
          {[0, 1, 2].map((index) => (
            <div key={index} className="wk-card wk-run-row is-skeleton" />
          ))}
        </div>
      ) : shown.length ? (
        [...groups].map(([day, dayRuns]) => (
          <section key={day} className="wk-day">
            <h2>{day}</h2>
            <div className="wk-runs">
              {dayRuns.map((run) => (
                <RunRow key={run.id} run={run} workspaceName={workspaceName(run.workspaceId)} />
              ))}
            </div>
          </section>
        ))
      ) : (
        <div className="wk-card wk-history-empty">
          <span className="wk-glyph is-new">
            <WfIcon name="flow" size={18} />
          </span>
          <b>{filter === "todos" ? "Todavía no corriste ningún workflow" : `Nada en «${active?.label}»`}</b>
          <p>En el composer escribe /workflow y elige uno: cada corrida queda acá con su avance.</p>
        </div>
      )}
    </div>
  );
};

const RunRow = ({ run, workspaceName }: { run: WorkflowRun; workspaceName: string }) => {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const status = STATUS[run.status];
  const done = run.steps.filter((step) => step.state === "done").length;
  const current = run.steps[run.current];
  const isOpen = ["running", "waiting", "paused"].includes(run.status);
  const act = async (action: WorkflowAction) => {
    setBusy(true);
    setNotice(null);
    try {
      await controlWorkflowRun(run.id, action);
      await queryClient.invalidateQueries({ queryKey: ["workflow-runs"] });
    } catch (error) {
      setNotice(error instanceof Error ? error.message : String(error));
    } finally {
      setBusy(false);
    }
  };
  const openSession = () => {
    if (run.sessionId) void navigate({ to: "/w/$workspaceId/s/$sessionId", params: { workspaceId: run.workspaceId, sessionId: run.sessionId } });
    else void navigate({ to: "/w/$workspaceId", params: { workspaceId: run.workspaceId } });
  };
  return (
    <article className="wk-card wk-run-row" data-status={run.status} style={{ "--hue": hueOf(run.icon) } as CSSProperties}>
      <span className="wk-glyph">
        <WfIcon name={run.icon} size={18} />
      </span>
      <div className="wk-run-main">
        <div className="wk-run-title">
          <b>{run.name}</b>
          <span className="wk-run-pill" data-tone={status.tone}>
            {status.tone === "live" ? <i className="wk-run-dots" aria-hidden="true" /> : null}
            {status.label}
          </span>
        </div>
        <p className="wk-run-task">{run.task || "Sin texto: usó el contexto de la sesión"}</p>
        <div className="wk-run-meta">
          <span>{workspaceName}</span>
          <span>{relativeTime(run.startedAt)}</span>
          <span>{duration((run.endedAt ?? Date.now()) - run.startedAt)}</span>
          <span>
            {done}/{run.steps.length} pasos
          </span>
        </div>
      </div>
      <div className="wk-run-side">
        <ol className="wk-run-steps" aria-label={`Avance: ${done} de ${run.steps.length}`}>
          {run.steps.map((step, index) => (
            <li key={step.id} data-state={step.state} data-kind={step.kind} title={`${index + 1}. ${step.label}`}>
              {step.state === "done" ? <WfIcon name="tick" size={12} /> : <WfIcon name={kindOf(step.kind).icon} size={11} />}
            </li>
          ))}
        </ol>
        <span className="wk-run-where">{current && run.status !== "done" ? `${isOpen ? "En" : "Quedó en"} ${run.current + 1}/${run.steps.length} · ${current.label}` : "Todos los pasos"}</span>
        <div className="wk-run-actions">
          {run.status === "stopped" || run.status === "error" ? (
            <button type="button" className="wk-btn wk-btn-primary wk-btn-sm" disabled={busy} onClick={() => void act("retry")}>
              <WfIcon name="play" size={14} />
              Reanudar
            </button>
          ) : null}
          {run.status === "done" ? (
            <button type="button" className="wk-btn wk-btn-sm" disabled={busy} onClick={() => void act("restart")}>
              Correr otra vez
            </button>
          ) : null}
          <button type="button" className="wk-btn wk-btn-sm wk-btn-quiet" onClick={openSession}>
            Abrir sesión
          </button>
        </div>
        {notice ? (
          <p className="wk-run-notice" role="alert">
            {notice}
          </p>
        ) : null}
      </div>
    </article>
  );
};
