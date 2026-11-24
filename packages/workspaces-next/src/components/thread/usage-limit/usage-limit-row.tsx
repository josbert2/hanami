import { useEffect, useState } from "react";
import "@/styles/usage-limit-row.css";
import type { UsageLimit } from "../thread-types";
import { continueSession } from "./continue-session";
import { useContinueStore } from "./continue-store";

const MINUTE_MS = 60_000;
// a minute past the reset, so the first message doesn't land on the edge of the window
const AFTER_RESET_MS = MINUTE_MS;

const clockOf = (at: number) => {
  const date = new Date(at);
  const time = date.toLocaleTimeString("es", { hour: "2-digit", minute: "2-digit" });
  return date.toDateString() === new Date().toDateString() ? `a las ${time}` : `el ${date.toLocaleDateString("es", { weekday: "long" })} a las ${time}`;
};

const waitOf = (ms: number) => {
  const minutes = Math.max(1, Math.round(ms / MINUTE_MS));
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  return minutes % 60 ? `${hours} h ${minutes % 60} min` : `${hours} h`;
};

// The run stopped at the plan's usage limit: when it resets, and continuing now or on its own at the reset.
export const UsageLimitRow = ({ limit }: { limit: UsageLimit }) => {
  const scheduled = useContinueStore((state) => state.scheduled[limit.sessionId]);
  const [now, setNow] = useState(Date.now);
  const [state, setState] = useState<"idle" | "sending" | "done">("idle");
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), MINUTE_MS);
    return () => window.clearInterval(timer);
  }, []);

  const isWaiting = Boolean(limit.resetsAt && limit.resetsAt > now);
  const when = limit.resetsAt ? (isWaiting ? `se reinicia ${clockOf(limit.resetsAt)} (en ${waitOf(limit.resetsAt - now)})` : "ya se reinició") : "no avisó cuándo se reinicia";

  const continueNow = async () => {
    setState("sending");
    useContinueStore.getState().cancel(limit.sessionId);
    setState((await continueSession(limit.workspaceId, limit.sessionId)) ? "done" : "idle");
  };

  return (
    <div className="limit-row" role="status">
      <span className="limit-row-dot" aria-hidden="true" />
      <p className="limit-row-text">
        <b>Llegaste al límite de uso{limit.window ? ` (${limit.window})` : ""}</b>
        <span>{state === "done" ? "Seguí con el chat." : scheduled ? `Sigue sola ${clockOf(scheduled.at)}.` : `${capitalize(when)}.`}</span>
      </p>
      {state === "done" ? null : scheduled ? (
        <button type="button" className="limit-row-btn" onClick={() => useContinueStore.getState().cancel(limit.sessionId)}>
          Cancelar
        </button>
      ) : (
        <span className="limit-row-actions">
          {isWaiting && limit.resetsAt ? (
            <button type="button" className="limit-row-btn is-main" onClick={() => useContinueStore.getState().schedule({ workspaceId: limit.workspaceId, sessionId: limit.sessionId, at: (limit.resetsAt ?? now) + AFTER_RESET_MS })}>
              Continuar al reiniciarse
            </button>
          ) : null}
          <button type="button" className={isWaiting ? "limit-row-btn" : "limit-row-btn is-main"} disabled={state === "sending"} onClick={() => void continueNow()}>
            {state === "sending" ? "Continuando…" : isWaiting ? "Probar ahora" : "Continuar"}
          </button>
        </span>
      )}
    </div>
  );
};

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
