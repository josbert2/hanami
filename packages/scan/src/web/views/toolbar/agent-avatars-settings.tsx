import { useSignal } from "@preact/signals";
import { useEffect } from "preact/hooks";
import { COMPANION_PREVIEW_MS } from "~web/constants";
import {
  AVATAR_COLORS,
  loadAgentAvatars,
  setAgentAvatar,
  signalAgentAvatars,
  signalAvatarPreview,
} from "~web/utils/agent-avatars";
import { ANY_AGENT, fetchClaudeAgents } from "~web/utils/agentation-server";
import { previewCompanionState } from "~web/utils/companion-settings";

let avatarPreviewTimeoutId = 0;

// Picking a color shows the character in it for a moment, working, so you see how that agent will look.
const tryAvatarColor = (color: string | null) => {
  window.clearTimeout(avatarPreviewTimeoutId);
  signalAvatarPreview.value = color;
  previewCompanionState("working");
  avatarPreviewTimeoutId = window.setTimeout(() => {
    signalAvatarPreview.value = null;
  }, COMPANION_PREVIEW_MS);
};

// One row per Claude session: its color is the look the island takes while that session works on a request.
export const AgentAvatarsSettings = () => {
  const agentNames = useSignal<Array<string>>([]);

  useEffect(() => {
    void loadAgentAvatars();
    fetchClaudeAgents().then(
      (agents) => {
        agentNames.value = agents.map((agent) => agent.name).filter((name) => name !== ANY_AGENT);
      },
      () => {},
    );
  }, []);

  const avatars = signalAgentAvatars.value;
  const names = [...new Set([...agentNames.value, ...Object.keys(avatars)])].sort((first, second) =>
    first.localeCompare(second),
  );

  return (
    <div className="ws-stack" data-ws-title="Avatares por agente">
      <div className="ws-txt">
        <div className="ws-lbl">Avatares por agente</div>
        <div className="ws-hint">
          Cuando ese agente toma un pedido, el personaje de la isla cambia a su color.
        </div>
      </div>
      {names.length === 0 && <span className="ws-hint">No hay sesiones abiertas.</span>}
      {names.length > 0 && (
        <div className="flex flex-col gap-2">
          {names.map((agentName) => (
            <div key={agentName} className="flex items-center gap-2 min-w-0">
              <span className="w-[96px] shrink-0 truncate text-[12px] text-[#e4e6ea]" title={agentName}>
                {agentName}
              </span>
              <div className="ws-swatches" style={{ gap: 6 }}>
                <button
                  type="button"
                  title="Sin color propio"
                  aria-pressed={!avatars[agentName]}
                  onClick={() => {
                    void setAgentAvatar(agentName, null);
                    tryAvatarColor(null);
                  }}
                  className="ws-chip"
                  style={{ height: 20, padding: "0 6px", fontSize: 10.5 }}
                >
                  Normal
                </button>
                {AVATAR_COLORS.map((color) => (
                  <button
                    key={color}
                    type="button"
                    title={color}
                    aria-pressed={avatars[agentName] === color}
                    onClick={() => {
                      void setAgentAvatar(agentName, color);
                      tryAvatarColor(color);
                    }}
                    className="ws-sw"
                    style={{ background: color }}
                  />
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
