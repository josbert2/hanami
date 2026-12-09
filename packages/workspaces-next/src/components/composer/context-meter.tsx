import { useState } from "react";
import { CONTEXT_HIGH_PERCENT, CONTEXT_HIGH_TOKENS, CONTEXT_MID_PERCENT, CONTEXT_MID_TOKENS, CONTEXT_RING_LENGTH_PX, COST_DECIMALS } from "./composer-constants";
import { ContextRingIcon } from "./composer-icons";
import type { ContextUsage } from "./composer-types";
import { compactTokens } from "./utils/compact-tokens";

interface ContextMeterProps {
  usage: ContextUsage | null;
  contextWindow: number;
  modelLabel: string;
  // Set when the session can be continued in a new one: past the threshold, a bubble over the meter offers it.
  onNewSession?: () => void;
}

type ContextLevel = "low" | "mid" | "high";
const LEVEL_RANK: Record<ContextLevel, number> = { low: 0, mid: 1, high: 2 };

const contextLevel = (used: number, percent: number): ContextLevel =>
  used >= CONTEXT_HIGH_TOKENS || percent >= CONTEXT_HIGH_PERCENT ? "high" : used >= CONTEXT_MID_TOKENS || percent >= CONTEXT_MID_PERCENT ? "mid" : "low";

const ContextRow = ({ label, value }: { label: string; value: number }) => (
  <div className="context-row">
    <span>{label}</span>
    <span>{compactTokens(value)}</span>
  </div>
);

// «No volver a mostrar» turns the bubble off for every session; the ring still changes color, and clicking it opens the
// bubble by hand (with «Volver a avisarme»).
const NUDGE_OFF_KEY = "lens-ws-context-nudge-off";
const isNudgeOffSaved = () => {
  try {
    return localStorage.getItem(NUDGE_OFF_KEY) === "1";
  } catch {
    return false;
  }
};

export const ContextMeter = ({ usage, contextWindow, modelLabel, onNewSession }: ContextMeterProps) => {
  // «Ahora no» hides the bubble until the next level: dismissed at yellow, it comes back at red.
  const [dismissedLevel, setDismissedLevel] = useState<ContextLevel>("low");
  const [isNudgeOff, setIsNudgeOff] = useState(isNudgeOffSaved);
  const [isOpenedByHand, setIsOpenedByHand] = useState(false);
  if (!usage) return <div className="context-wrap" id="context-wrap" hidden></div>;
  const used = usage.input + usage.cacheRead + usage.cacheWrite + usage.output;
  const percent = Math.round(Math.min(1, used / contextWindow) * 100);
  // The ring fills toward the point where a new session pays off (or the window, if that comes first), so it reads the
  // same as its color and the bubble; the card keeps the share of the window.
  const ratio = Math.min(1, Math.max(used / CONTEXT_HIGH_TOKENS, used / contextWindow));
  const level = contextLevel(used, percent);
  // Yellow only colors the ring; the bubble opens by itself at red (or by hand, clicking the ring).
  const isNudging = Boolean(onNewSession) && level !== "low" && (isOpenedByHand || (level === "high" && !isNudgeOff && LEVEL_RANK[level] > LEVEL_RANK[dismissedLevel]));
  const later = () => {
    setDismissedLevel(level);
    setIsOpenedByHand(false);
  };
  const setNudgeOff = (isOff: boolean) => {
    try {
      if (isOff) localStorage.setItem(NUDGE_OFF_KEY, "1");
      else localStorage.removeItem(NUDGE_OFF_KEY);
    } catch {
      // Without storage it still holds for this view.
    }
    setIsNudgeOff(isOff);
    if (isOff) later();
  };
  return (
    <div className="context-wrap" id="context-wrap" data-nudging={isNudging || undefined}>
      {isNudging ? (
        <div className="context-nudge" role="dialog" aria-labelledby="context-nudge-title" data-level={level}>
          <div className="context-nudge-head">
            <strong id="context-nudge-title">{level === "high" ? "Conviene una sesión nueva" : "La sesión se está alargando"}</strong>
            <span>{compactTokens(used)}</span>
          </div>
          <div className="context-nudge-bar" aria-hidden="true">
            <i style={{ width: `${Math.round(ratio * 100)}%` }}></i>
          </div>
          <p>Cada mensaje relee toda la conversación. Una sesión nueva arranca desde un resumen y cuesta mucho menos.</p>
          <button
            type="button"
            className="context-nudge-go"
            onClick={() => {
              later();
              onNewSession?.();
            }}
          >
            Seguir en sesión nueva
          </button>
          <div className="context-nudge-foot">
            <button type="button" onClick={() => setNudgeOff(!isNudgeOff)}>
              {isNudgeOff ? "Volver a avisarme" : "No volver a mostrar"}
            </button>
            <button type="button" onClick={later}>
              Ahora no
            </button>
          </div>
        </div>
      ) : null}
      <button type="button" className="context-meter" id="context-meter" aria-describedby="context-card" data-level={level} onClick={() => onNewSession && level !== "low" && setIsOpenedByHand((open) => !open)}>
        <ContextRingIcon arcDash={`${CONTEXT_RING_LENGTH_PX * ratio} ${CONTEXT_RING_LENGTH_PX}`} />
        <span id="context-percent">{compactTokens(used)}</span>
      </button>
      <div className="context-card" id="context-card" role="tooltip">
        <div className="context-head">
          <span>{compactTokens(used)} tokens</span>
          <span>
            {percent}% de {compactTokens(contextWindow)}
          </span>
        </div>
        <div className="context-bar" data-level={level}>
          <i style={{ width: `${Math.round(ratio * 100)}%` }}></i>
        </div>
        <div className="context-scale">
          <span>Lo que Claude relee en cada mensaje</span>
          <span>sesión nueva a {compactTokens(CONTEXT_HIGH_TOKENS)}</span>
        </div>
        <div className="context-rows">
          <ContextRow label="Entrada" value={usage.input} />
          <ContextRow label="Caché leída" value={usage.cacheRead} />
          <ContextRow label="Caché escrita" value={usage.cacheWrite} />
          <ContextRow label="Salida" value={usage.output} />
        </div>
        <div className="context-foot">
          {usage.costUsd !== undefined ? (
            <>
              <span>Costo estimado del pedido</span>
              <span>US${usage.costUsd.toFixed(COST_DECIMALS)}</span>
            </>
          ) : (
            <>
              <span>Modelo</span>
              <span>{modelLabel}</span>
            </>
          )}
        </div>
        <div className="context-note">{level === "high" ? "Conversación larga: cada mensaje la vuelve a leer entera. Usa «Seguir en sesión nueva» en el menú de la pestaña o /compact." : "Con tu plan no se cobra aparte; el costo es una estimación."}</div>
      </div>
    </div>
  );
};
