import { useQuery, useQueryClient } from "@tanstack/react-query";
import { type CSSProperties, useEffect, useState } from "react";
import { WfIcon } from "@/components/views/workflows/workflow-icons";
import { controlWorkflowRun, hueOf, type WorkflowAction, kindOf, type WorkflowRun, workflowRunsQuery } from "@/components/views/workflows/workflows-api";
import { useLiveEvent } from "@/live/use-live-event";
import "@/styles/workflows.css";
import "./workflow-stepper.css";

const ACTIVE = new Set<WorkflowRun["status"]>(["running", "waiting", "paused"]);
// Un workflow terminado se queda a la vista un rato, para que se vea cómo cerró.
const SHOW_ENDED_MS = 3 * 60 * 1000;

const STATUS_LABEL: Record<WorkflowRun["status"], string> = {
  running: "Trabajando",
  waiting: "Te espera",
  paused: "En pausa",
  done: "Listo",
  stopped: "Detenido",
  error: "Se cortó",
};

// 1:05 · 12:40 · 1:02:03: el reloj del paso que corre, segundo a segundo.
const clock = (ms: number) => {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const sec = String(total % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${sec}` : `${m}:${sec}`;
};

// La barra de avance del workflow de esta sesión, pegada arriba del composer. Mismo material que la vista
// (vidrio oscuro con luz en la arista y el color del workflow); la Pausa es lo único en vidrio claro.
export const WorkflowStepper = ({ sessionId }: { sessionId: string | null }) => {
  const queryClient = useQueryClient();
  const runs = useQuery(workflowRunsQuery(sessionId));
  const [hidden, setHidden] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // Un aviso dentro de la barra en vez del alert del navegador; se va solo a los 6 s.
  const [notice, setNotice] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());
  useLiveEvent("workflow", () => void queryClient.invalidateQueries({ queryKey: ["workflow-runs"] }));

  const run = (runs.data ?? []).findLast((candidate) => ACTIVE.has(candidate.status) || now - (candidate.endedAt ?? 0) < SHOW_ENDED_MS);
  const isRunning = run?.status === "running";
  // El reloj late cada segundo solo mientras algo corre; si no, cada 30 s basta para esconder lo terminado.
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), isRunning ? 1000 : 30000);
    return () => window.clearInterval(timer);
  }, [isRunning]);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 6000);
    return () => window.clearTimeout(timer);
  }, [notice]);

  if (!sessionId || !run || hidden === run.id) return null;
  const isActive = ACTIVE.has(run.status);
  const current = run.steps[run.current];
  const done = run.steps.filter((step) => step.state === "done" || step.state === "skipped").length;
  const progress = run.status === "done" ? 1 : done / Math.max(run.steps.length, 1);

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

  return (
    <section className="wfs" data-status={run.status} aria-label={`Workflow ${run.name}`} style={{ "--hue": hueOf(run.icon), "--progress": progress, "--n": run.steps.length } as CSSProperties}>
      <header className="wfs-head">
        <span className="wfs-glyph">
          <WfIcon name={run.icon} size={15} />
        </span>
        <span className="wfs-title">
          <b>{run.name}</b>
          <span className="wfs-now" aria-live="polite">
            {isActive && current ? (
              <>
                <span className="wfs-count">
                  {run.current + 1}/{run.steps.length}
                </span>
                <span className={isRunning ? "wfs-current is-live" : "wfs-current"}>{current.label}</span>
              </>
            ) : (
              <span className="wfs-current">{(run.status === "stopped" || run.status === "error") && current ? `Quedó en ${run.current + 1}/${run.steps.length} · ${current.label}` : STATUS_LABEL[run.status]}</span>
            )}
          </span>
        </span>
        <span className="wfs-state" data-status={run.status}>
          {isRunning ? <i className="wfs-dots" aria-hidden="true" /> : null}
          {STATUS_LABEL[run.status]}
          <span className="wfs-clock">{clock((run.endedAt ?? now) - (isRunning ? (run.updatedAt ?? run.startedAt) : run.startedAt))}</span>
        </span>
        <span className="wfs-actions">
          {run.status === "running" ? (
            <button type="button" className="wfs-btn" disabled={busy} onClick={() => void act("pause")} title="Termina el paso actual y no sigue hasta que digas">
              <WfIcon name="pause" size={14} />
              Pausar
            </button>
          ) : null}
          {run.status === "paused" ? (
            <button type="button" className="wfs-btn" disabled={busy} onClick={() => void act("resume")}>
              <WfIcon name="play" size={14} />
              Seguir
            </button>
          ) : null}
          {run.status === "waiting" || run.status === "paused" ? (
            <button type="button" className="wfs-btn" disabled={busy} onClick={() => void act("skip")}>
              Saltar
            </button>
          ) : null}
          {run.status === "stopped" || run.status === "error" ? (
            <>
              <button type="button" className="wfs-btn is-quiet" disabled={busy} onClick={() => void act("restart")} title="Vuelve a correr todos los pasos desde el primero">
                Desde el inicio
              </button>
              <button type="button" className="wfs-btn is-primary" disabled={busy} onClick={() => void act("retry")} title={current ? `Vuelve a correr «${current.label}» y sigue` : undefined}>
                <WfIcon name="play" size={14} />
                Reanudar
              </button>
            </>
          ) : null}
          {run.status === "done" ? (
            <button type="button" className="wfs-btn is-quiet" disabled={busy} onClick={() => void act("restart")}>
              Correr otra vez
            </button>
          ) : null}
          {isActive ? (
            <button type="button" className="wfs-btn is-quiet" disabled={busy} onClick={() => void act("stop")}>
              Detener
            </button>
          ) : (
            <button type="button" className="wfs-btn is-icon" aria-label="Ocultar" onClick={() => setHidden(run.id)}>
              <WfIcon name="close" size={11} />
            </button>
          )}
        </span>
      </header>
      {notice ? (
        <div className="wfs-notice" role="alert">
          <i className="wfs-notice-dot" aria-hidden="true" />
          <span>{notice}</span>
          <button type="button" className="wfs-notice-close" aria-label="Cerrar aviso" onClick={() => setNotice(null)}>
            <WfIcon name="close" size={10} />
          </button>
        </div>
      ) : null}
      <div className="wfs-rail" aria-hidden="true">
        <span className="wfs-rail-fill" />
      </div>
      <ol className="wfs-steps">
        {run.steps.map((step, index) => (
          <li key={step.id} data-state={step.state} data-kind={step.kind} title={step.detail ? `${step.label} · ${step.detail}` : step.label} aria-current={index === run.current && isActive ? "step" : undefined}>
            <span className="wfs-stop">
              {step.state === "done" ? <WfIcon name="tick" size={15} /> : step.state === "running" ? <i className="wfs-spinner" aria-hidden="true" /> : <WfIcon name={kindOf(step.kind).icon} size={14} />}
            </span>
            <span className="wfs-label">{step.label}</span>
          </li>
        ))}
      </ol>
    </section>
  );
};
