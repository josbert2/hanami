import { signalIsAgentationUnreachable } from "~web/utils/agentation-status";
import { AgentationSettings } from "./agentation-settings";

// The lens's full settings, also reachable from the island; same panel as the lens menu, so they never drift apart.
export const IslandSettingsPanel = () => (
  <div
    className="h-full overflow-y-auto overscroll-contain rounded-[14px] bg-[#0a0a0a] font-mono text-[11px] text-white"
    style={{ border: "1px solid #1e1e1e" }}
  >
    <AgentationSettings isServerAvailable={!signalIsAgentationUnreachable.value} />
  </div>
);
