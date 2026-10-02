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
import { cn } from "~web/utils/helpers";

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
    <div className="px-3 py-2.5" style={{ borderTop: "1px solid #1a1a1a" }}>
      <div className="text-white">Avatares por agente</div>
      <div className="mb-1.5 text-[10.5px] leading-4 text-[#666]">
        Cuando ese agente toma un pedido, el personaje de la isla cambia a su color.
      </div>
      {names.length === 0 && <span className="text-[#666]">No hay sesiones abiertas.</span>}
      <div className="flex flex-col gap-1.5">
        {names.map((agentName) => (
          <div key={agentName} className="flex items-center gap-2 min-w-0">
            <span className="w-[110px] shrink-0 truncate text-[#ccc]" title={agentName}>
              {agentName}
            </span>
            <div className="flex flex-wrap items-center gap-1">
              <button
                type="button"
                title="Sin color propio"
                aria-pressed={!avatars[agentName]}
                onClick={() => {
                  void setAgentAvatar(agentName, null);
                  tryAvatarColor(null);
                }}
                className={cn(
                  "h-5 px-1.5 rounded text-[10px]",
                  avatars[agentName] ? "text-[#777] hover:text-white" : "bg-[#1e1e1e] text-white",
                )}
                style={{ border: "1px solid #2a2a2a" }}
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
                  className="w-5 h-5 rounded-full transition-transform hover:scale-110"
                  style={{
                    background: color,
                    boxShadow:
                      avatars[agentName] === color ? "0 0 0 2px #0a0a0a, 0 0 0 3.5px #fff" : "none",
                  }}
                />
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
