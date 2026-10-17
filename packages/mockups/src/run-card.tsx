import { sessionUrl } from "./api";
import type { Run } from "./types";
import { useWorkingLog } from "./working-canvas";

const KIND_TITLES: Record<string, string> = { implement: "Pasando a código", apply: "Aplicando cambios al código", vary: "Versión aparte", edit: "Cambio en el mockup" };
const STATE_TEXT: Record<Run["state"], string> = { working: "Trabajando", approval: "Te pregunta algo", finished: "Listo", error: "Falló", stopped: "Detenido" };
const STEPS_SHOWN = 6;

const clock = (ms: number) => {
  const seconds = Math.max(0, Math.round(ms / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
};

// Left column: what a mockup action («A código», «Aparte», a change) is doing in its Workspaces session — its state,
// time, the step it's on and the last steps — with the session one click away. Closing it only hides the card.
export const RunCard = ({ run, kind, onClose }: { run: Run; kind: string; onClose: () => void }) => {
  const { log, now } = useWorkingLog(run);
  const isLive = run.state === "working" || run.state === "approval";
  const elapsed = (isLive ? now : (run.endedAt ?? now)) - (run.startedAt ?? now);
  return (
    <section className="float side-card run-card" data-state={run.state} aria-label="En curso">
      <div className="drawer-head run-card-head">
        <span>{KIND_TITLES[kind] ?? "En curso"}</span>
        <em className={`run-chip is-${run.state}`}>{STATE_TEXT[run.state]}</em>
        <em>{clock(elapsed)}</em>
      </div>
      {isLive ? <p className="run-now">{run.state === "approval" ? "Espera tu respuesta en la sesión" : (run.activity ?? "Pensando…")}</p> : null}
      {log.length > 1 ? (
        <ol className="run-steps">
          {log.slice(-STEPS_SHOWN - 1, -1).reverse().map((step) => (
            <li key={`${step.at}-${step.text}`}>{step.text}</li>
          ))}
        </ol>
      ) : null}
      <div className="run-actions">
        <button type="button" className="btn ghost" onClick={() => window.open(sessionUrl(run), "_blank")}>
          Ver la sesión
        </button>
        {!isLive ? (
          <button type="button" className="btn ghost" onClick={onClose}>
            Cerrar
          </button>
        ) : null}
      </div>
    </section>
  );
};
