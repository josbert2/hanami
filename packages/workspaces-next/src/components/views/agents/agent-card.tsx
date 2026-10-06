import { memo } from "react";
import { CARD_AVATAR_PX, MODEL_CHOICES } from "./agents-constants";
import type { Agent } from "./agents-types";
import { AvatarCanvas } from "./avatar-canvas";
import { triggerSummary } from "./utils/trigger-summary";

interface AgentCardProps {
  agent: Agent;
  scopeLabel: string;
  appliesHere: boolean;
  onCall: (agentId: string) => void;
  onEdit: (agentId: string) => void;
}

export const AgentCard = memo(
  ({ agent, scopeLabel, appliesHere, onCall, onEdit }: AgentCardProps) => {
    const triggers = triggerSummary(agent);
    const modelLabel =
      MODEL_CHOICES.find((choice) => choice.value === agent.model)?.label ?? "El de la sesión";
    return (
      <article
        className="agent-card"
        data-agent-card={agent.id}
        tabIndex={0}
        onClick={() => onEdit(agent.id)}
      >
        <div className="agent-card-top">
          <AvatarCanvas
            avatar={agent.avatar}
            sizePx={CARD_AVATAR_PX}
            className="agent-card-avatar"
          />
          <div className="agent-card-title">
            <b>{agent.name}</b>
            <span>{agent.label || ""}</span>
          </div>
        </div>
        <p>{agent.description}</p>
        <div className="agent-card-meta">
          <span className="agent-chip">{modelLabel}</span>
          <span className="agent-chip">{(agent.tools ?? []).length} herramientas</span>
          <span className={agent.scope === "workspaces" ? "agent-chip is-scoped" : "agent-chip"}>
            {scopeLabel}
          </span>
          {triggers ? (
            <span className="agent-chip is-trigger" title={triggers}>
              ⚡ {triggers}
            </span>
          ) : null}
        </div>
        <div className="agent-card-actions">
          <button
            type="button"
            className="gh-fix"
            data-agent-use={agent.id}
            disabled={!appliesHere}
            title={appliesHere ? undefined : "No está disponible en este workspace"}
            onClick={(event) => {
              event.stopPropagation();
              onCall(agent.id);
            }}
          >
            Llamar
          </button>
          <button type="button" className="gh-fix is-quiet" data-agent-edit={agent.id}>
            Editar
          </button>
        </div>
      </article>
    );
  },
);
