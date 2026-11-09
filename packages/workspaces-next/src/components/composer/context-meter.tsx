import { CONTEXT_HIGH_PERCENT, CONTEXT_MID_PERCENT, CONTEXT_RING_LENGTH_PX, COST_DECIMALS } from "./composer-constants";
import { ContextRingIcon } from "./composer-icons";
import type { ContextUsage } from "./composer-types";
import { compactTokens } from "./utils/compact-tokens";

interface ContextMeterProps {
  usage: ContextUsage | null;
  contextWindow: number;
  modelLabel: string;
}

const contextLevel = (percent: number) => (percent >= CONTEXT_HIGH_PERCENT ? "high" : percent >= CONTEXT_MID_PERCENT ? "mid" : "low");

const ContextRow = ({ label, value }: { label: string; value: number }) => (
  <div className="context-row">
    <span>{label}</span>
    <span>{compactTokens(value)}</span>
  </div>
);

export const ContextMeter = ({ usage, contextWindow, modelLabel }: ContextMeterProps) => {
  if (!usage) return <div className="context-wrap" id="context-wrap" hidden></div>;
  const used = usage.input + usage.cacheRead + usage.cacheWrite + usage.output;
  const ratio = Math.min(1, used / contextWindow);
  const percent = Math.round(ratio * 100);
  const level = contextLevel(percent);
  return (
    <div className="context-wrap" id="context-wrap">
      <button type="button" className="context-meter" id="context-meter" aria-describedby="context-card" data-level={level}>
        <ContextRingIcon arcDash={`${CONTEXT_RING_LENGTH_PX * ratio} ${CONTEXT_RING_LENGTH_PX}`} />
        <span id="context-percent">{percent}%</span>
      </button>
      <div className="context-card" id="context-card" role="tooltip">
        <div className="context-head">
          <span>{percent}%</span>
          <span>
            {compactTokens(used)} / {compactTokens(contextWindow)} tokens
          </span>
        </div>
        <div className="context-bar" data-level={level}>
          <i style={{ width: `${percent}%` }}></i>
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
        <div className="context-note">{percent >= CONTEXT_HIGH_PERCENT ? "Conversación larga: cada mensaje la vuelve a leer entera. Usa «Seguir en sesión nueva» en el menú de la pestaña o /compact." : "Con tu plan no se cobra aparte; el costo es una estimación."}</div>
      </div>
    </div>
  );
};
