import { useQuery } from "@tanstack/react-query";
import { serverSettingsQuery } from "../general/general-queries";
import { useSaveServerSettings } from "../general/use-save-server-settings";
import { useAgentationStore } from "./agentation-store";

interface AgentationGroupProps {
  isSectionShown: (key: string) => boolean;
}

export const AgentationGroup = ({ isSectionShown }: AgentationGroupProps) => {
  const isConnected = useAgentationStore((state) => state.isConnected);
  const settings = useQuery(serverSettingsQuery);
  const saveSettings = useSaveServerSettings();
  const isWakeOn = settings.data?.agentationWake !== false;

  return (
    <section className="settings-group" data-settings-section="integrations" hidden={!isSectionShown("integrations")}>
      <h2>Agentation</h2>
      <div className="settings-card">
        <div className="settings-row">
          <div>
            <div className="settings-label">Conexión</div>
            <div className="settings-hint" id="settings-agentation-status">
              {isConnected ? "Conectado a localhost:4747" : "Sin conexión con localhost:4747 (levántalo con npx agentation-mcp server)"}
            </div>
          </div>
          <span className="settings-dot" id="settings-agentation-dot" data-connected={String(isConnected)}></span>
        </div>
        <div className="settings-row">
          <div>
            <div className="settings-label">Despertar workspaces</div>
            <div className="settings-hint">Si le mandas anotaciones a un workspace quieto, retoma su última sesión y las resuelve.</div>
          </div>
          <button type="button" className="switch" id="setting-wake" role="switch" aria-checked={isWakeOn} onClick={() => saveSettings.mutate({ agentationWake: !isWakeOn })}>
            <i></i>
          </button>
        </div>
      </div>
    </section>
  );
};
