import { useEffect, useState } from "react";
import type { Run } from "@/api/types";
import type { ToolItem } from "@/components/thread/thread-types";

const STEPS_SHOWN = 6;
const TICK_MS = 1000;

const elapsed = (from: number, to: number) => {
  const seconds = Math.max(0, Math.round((to - from) / 1000));
  return seconds < 60 ? `${seconds} s` : `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")} min`;
};

const STATE_LABELS: Record<Run["state"], string> = {
  working: "Trabajando",
  approval: "Esperando tu permiso",
  finished: "Listo",
  error: "Terminó con error",
  stopped: "Detenido",
};

const StepIcon = ({ status }: { status: ToolItem["status"] }) =>
  status === "running" ? (
    <span className="sx-step-spinner" aria-label="en curso" />
  ) : status === "error" ? (
    <svg viewBox="0 0 16 16" width="12" height="12" aria-label="falló">
      <path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  ) : (
    <svg viewBox="0 0 16 16" width="12" height="12" aria-label="hecho">
      <path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );

// Where the round is: the state with its clock (live while working, the total once done) and the steps it took
// (read, write, Mobbin…), each with its own state. Finished rounds fold their steps behind a count.
export const StudioRunStatus = ({ run, steps }: { run: Run; steps: ToolItem[] }) => {
  const isLive = run.state === "working" || run.state === "approval";
  const [now, setNow] = useState(Date.now());
  const [isOpen, setIsOpen] = useState(false);
  useEffect(() => {
    if (!isLive) return;
    const timer = setInterval(() => setNow(Date.now()), TICK_MS);
    return () => clearInterval(timer);
  }, [isLive]);

  const started = run.startedAt ?? now;
  const clock = elapsed(started, isLive ? now : (run.endedAt ?? now));
  // "idle" from the server means it was stopped.
  const state: Run["state"] = (run.state as string) === "idle" ? "stopped" : run.state;
  const showSteps = isLive || isOpen;
  const shown = isLive ? steps.slice(-STEPS_SHOWN) : steps;
  const hidden = steps.length - shown.length;

  return (
    <div className={`sx-status is-${state}`} role="status" aria-live="polite">
      <div className="sx-status-head">
        <span className="sx-status-mark" aria-hidden="true" />
        <span className="sx-status-text">
          <span className="sx-status-state">
            {STATE_LABELS[state] ?? "Trabajando"}
            <span className="sx-status-clock">{isLive ? clock : `en ${clock}`}</span>
          </span>
          {isLive && run.activity && <span className="sx-status-activity">{run.activity}</span>}
        </span>
        {!isLive && steps.length > 0 && (
          <button type="button" className="sx-link" aria-expanded={isOpen} onClick={() => setIsOpen(!isOpen)}>
            {isOpen ? "Ocultar pasos" : `${steps.length} paso${steps.length === 1 ? "" : "s"}`}
          </button>
        )}
      </div>
      {showSteps && steps.length > 0 && (
        <ol className="sx-steps">
          {hidden > 0 && <li className="sx-step is-more">{hidden} paso{hidden === 1 ? "" : "s"} antes</li>}
          {shown.map((step) => (
            <li key={step.id} className={`sx-step is-${step.status}`}>
              <StepIcon status={step.status} />
              <span>{step.summary || step.name}</span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
};
