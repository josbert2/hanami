import { Icon } from "./icons";
import type { ClaudeAgent, QueueState, QueuedAnnotation } from "./types";

export const ANY_AGENT = "*";
const AGENT_INSTRUCTION = "escucha anotaciones como relay";
const AGENTATION_COMMAND = "npx agentation-mcp server";

const STATE_PILLS: Record<QueueState, { label: string; tone: string }> = {
  draft: { label: "Sin enviar", tone: "neutral" },
  sending: { label: "Enviando…", tone: "info" },
  pending: { label: "Enviada", tone: "info" },
  acknowledged: { label: "Trabajando", tone: "warn" },
  resolved: { label: "Resuelta", tone: "ok" },
  dismissed: { label: "Descartada", tone: "neutral" },
  error: { label: "No se envió", tone: "err" },
};

export const isUnsent = (item: QueuedAnnotation) => item.state === "draft" || item.state === "error";

interface AnnotationTrayProps {
  queue: Array<QueuedAnnotation>;
  selectedId: number | null;
  agents: Array<ClaudeAgent>;
  agentName: string;
  isAgentationAvailable: boolean;
  sendError: string | null;
  onAgentChange: (agentName: string) => void;
  onSelect: (item: QueuedAnnotation) => void;
  onRemove: (item: QueuedAnnotation) => void;
  onSend: () => void;
  onAnnotateScreen: () => void;
  onCopy: (text: string, label: string) => void;
}

export const AnnotationTray = ({
  queue,
  selectedId,
  agents,
  agentName,
  isAgentationAvailable,
  sendError,
  onAgentChange,
  onSelect,
  onRemove,
  onSend,
  onAnnotateScreen,
  onCopy,
}: AnnotationTrayProps) => {
  const unsentCount = queue.filter(isUnsent).length;
  const isSending = queue.some((item) => item.state === "sending");
  const selectedAgent = agents.find((agent) => agent.name === agentName);
  const hasFailed = queue.some((item) => item.state === "error");

  return (
    <div className="tray">
      <div className="tray-head">
        <span className="strong">Cola de anotaciones</span>
        <span className="muted num">{queue.length}</span>
      </div>

      {queue.length === 0 ? (
        <div className="tray-empty">
          <span className="muted">Usa Anotar y toca un elemento del teléfono.</span>
          <button type="button" className="btn sm ghost" onClick={onAnnotateScreen}>
            Anotar la pantalla completa
          </button>
        </div>
      ) : (
        <div className="tray-list">
          {queue.map((item) => {
            const pill = STATE_PILLS[item.state];
            return (
              <div
                key={item.id}
                className={selectedId === item.id ? "queue-row is-selected" : "queue-row"}
                onClick={() => onSelect(item)}
              >
                <span className={`marker is-${selectedId === item.id ? "selected" : item.state}`}>{item.number}</span>
                <span className="queue-comment">{item.comment}</span>
                <span className={`pill ${pill.tone}`}>{pill.label}</span>
                {isUnsent(item) && (
                  <button
                    type="button"
                    className="queue-remove"
                    aria-label="Quitar de la cola"
                    onClick={(event) => {
                      event.stopPropagation();
                      onRemove(item);
                    }}
                  >
                    <Icon name="close" size={11} />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}

      {hasFailed && sendError && (
        <div className="tray-error">
          <span className="pill err">
            <span className="dot is-error" />
            No se pudo enviar
          </span>
          <span className="muted">
            {isAgentationAvailable ? sendError : "Agentation no responde. Tus anotaciones siguen en la cola."}
          </span>
          {!isAgentationAvailable && (
            <button type="button" className="field-copy" onClick={() => onCopy(AGENTATION_COMMAND, "Comando copiado")}>
              <span>{AGENTATION_COMMAND}</span>
              <Icon name="copy" size={13} />
            </button>
          )}
        </div>
      )}

      {isAgentationAvailable && agents.length === 0 && queue.length > 0 && (
        <div className="tray-hint">
          Ninguna sesión escucha. En Claude Code di
          <button type="button" className="field-copy" onClick={() => onCopy(AGENT_INSTRUCTION, "Instrucción copiada")}>
            <span>{AGENT_INSTRUCTION}</span>
            <Icon name="copy" size={13} />
          </button>
        </div>
      )}

      <div className="tray-foot">
        <label className="select-field tray-agent">
          <span className={selectedAgent?.isAlive || agentName === ANY_AGENT ? "dot" : "dot is-off"} />
          <select value={agentName} onChange={(event) => onAgentChange(event.target.value)} aria-label="Enviar a">
            <option value={ANY_AGENT}>Cualquier sesión</option>
            {agents.map((agent) => (
              <option key={agent.name} value={agent.name}>
                {agent.name} {agent.isAlive ? "· escuchando" : "· inactiva"}
              </option>
            ))}
          </select>
          <Icon name="chevron" size={11} />
        </label>
        <button type="button" className="btn primary" disabled={!unsentCount || isSending} onClick={onSend}>
          <Icon name="send-2" size={14} />
          {isSending ? "Enviando…" : hasFailed ? `Reintentar (${unsentCount})` : `Enviar (${unsentCount})`}
        </button>
      </div>
    </div>
  );
};
