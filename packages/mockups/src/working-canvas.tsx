import { useEffect, useState } from "react";
import { DitherField, DitherMark } from "./dither-field";
import { MochiAvatar } from "./mochi-avatar";
import type { Run } from "./types";

interface WorkingStep {
  text: string;
  at: number;
}

const LOG_KEPT = 8;
const TICK_MS = 1000;

const clock = (milliseconds: number) => {
  const seconds = Math.max(0, Math.round(milliseconds / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
};

// What the run is doing, step by step: every new activity line is kept with the time it showed up.
export const useWorkingLog = (run: Run | undefined) => {
  const [log, setLog] = useState<WorkingStep[]>([]);
  const [now, setNow] = useState(Date.now());
  const activity = run?.activity?.trim() ?? "";
  useEffect(() => {
    if (!activity) return;
    setLog((current) => (current.at(-1)?.text === activity ? current : [...current, { text: activity, at: Date.now() }].slice(-LOG_KEPT)));
  }, [activity]);
  const isLive = run?.state === "working" || run?.state === "approval";
  useEffect(() => {
    if (!isLive) return;
    const timer = window.setInterval(() => setNow(Date.now()), TICK_MS);
    return () => window.clearInterval(timer);
  }, [isLive]);
  return { log, now };
};

// The beUI surface's states, from the run: queued until it starts, generating while it works, refining once it
// writes the mockup file, then complete or error.
const surfaceStatus = (run: Run | undefined) => {
  if (!run) return "queued";
  if (run.state === "finished") return "complete";
  if (run.state === "error" || run.state === "stopped") return "error";
  return /escrib|writ|edit|mockup\.html/i.test(run.activity ?? "") ? "refining" : "generating";
};
const SURFACE_TEXT: Record<string, string> = { queued: "En cola", generating: "Generando", refining: "Refinando detalles", complete: "Listo", error: "No se pudo terminar" };

// The run's state as one of Mochi's own states.
const mochiStateOf = (run: Run | undefined) => {
  if (!run) return "thinking";
  if (run.state === "approval") return "question";
  if (run.state === "finished") return "finished";
  if (run.state === "error") return "error";
  if (run.state === "stopped") return "sleeping";
  return /busc|search|mobbin/i.test(run.activity ?? "") ? "searching" : "working";
};

const titleFor = (run: Run | undefined, isNewMockup: boolean) => {
  if (!run) return "Enviando el pedido…";
  if (run.state === "approval") return "Mochi te pregunta algo";
  if (run.state === "error") return "Algo falló";
  if (run.state === "stopped") return "Se detuvo";
  if (run.state === "finished") return isNewMockup ? "Listo, abriendo el mockup…" : "Listo";
  return isNewMockup ? "Mochi está armando tu mockup" : "Mochi está editando el mockup";
};

// The canvas while a new mockup is being made: Mochi, what it's doing now, the steps so far with their times, and a
// sketch of a page drawing itself underneath. It opens the mockup on its own once the agent registers it.
export const WorkingCanvas = ({ run, request, onOpenRun, onDismiss }: { run: Run | undefined; request: string; onOpenRun: (() => void) | null; onDismiss: () => void }) => {
  const { log, now } = useWorkingLog(run);
  const startedAt = run?.startedAt ?? log[0]?.at ?? now;
  const endedAt = run?.endedAt ?? now;
  const isLive = !run || run.state === "working" || run.state === "approval";

  return (
    <div className="working" data-state={run?.state ?? "sending"}>
      <div className="working-surface" data-status={surfaceStatus(run)} aria-hidden="true">
        <DitherField />
        <span className="working-surface-tag num">mockup.html</span>
        <span className="working-surface-status">
          <DitherMark status={surfaceStatus(run)} />
          <span key={surfaceStatus(run)}>{SURFACE_TEXT[surfaceStatus(run)]}</span>
        </span>
      </div>
      <section className="working-card" aria-live="polite">
        <div className="working-head">
          <span className="working-avatar" data-live={isLive || undefined}>
            <MochiAvatar state={mochiStateOf(run)} size={46} />
          </span>
          <div className="working-title">
            <h2>{titleFor(run, true)}</h2>
            <p className="working-request">{request}</p>
          </div>
          <span className="working-clock num">{clock(endedAt - startedAt)}</span>
        </div>
        {run?.state === "error" && run.errorText ? <p className="working-error">{run.errorText}</p> : null}
        <ol className="working-log">
          {log.length ? (
            log.map((step, index) => {
              const isNow = index === log.length - 1 && isLive;
              return (
                <li key={`${step.at}-${index}`} data-now={isNow || undefined}>
                  <span className="working-dot" aria-hidden="true" />
                  <span className="working-text">{step.text}</span>
                  <em className="num">{clock(step.at - startedAt)}</em>
                </li>
              );
            })
          ) : (
            <li data-now>
              <span className="working-dot" aria-hidden="true" />
              <span className="working-text">{run ? "Leyendo el pedido y el proyecto…" : "Enviando el pedido a Workspaces…"}</span>
            </li>
          )}
        </ol>
        <div className="working-actions">
          {onOpenRun ? (
            <button type="button" className={run?.state === "approval" ? "btn primary" : "btn line"} onClick={onOpenRun}>
              {run?.state === "approval" ? "Responder en la sesión" : "Ver la sesión"}
            </button>
          ) : null}
          {!isLive ? (
            <button type="button" className="btn" onClick={onDismiss}>
              Cerrar
            </button>
          ) : null}
        </div>
      </section>
    </div>
  );
};

// While an existing mockup is being edited: a strip over it with what Mochi is doing and for how long.
export const WorkingStrip = ({ run, onOpenRun }: { run: Run; onOpenRun: (() => void) | null }) => {
  const { now } = useWorkingLog(run);
  const startedAt = run.startedAt ?? now;
  return (
    <button type="button" className="working-strip" data-state={run.state} onClick={onOpenRun ?? undefined} disabled={!onOpenRun}>
      <span className="working-avatar small" data-live>
        <MochiAvatar state={mochiStateOf(run)} size={32} />
      </span>
      <span className="working-strip-text">
        <b>{titleFor(run, false)}</b>
        <span>{run.state === "approval" ? "Toca para responder en la sesión" : (run.activity ?? "Pensando…")}</span>
      </span>
      <em className="num">{clock(now - startedAt)}</em>
    </button>
  );
};
