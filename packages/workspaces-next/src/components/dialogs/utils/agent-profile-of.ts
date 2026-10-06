import type { Workspace } from "@/api/types";
import type { AgentProfile } from "@/components/sidebar/sidebar-api";

const textField = (stored: object, key: string, fallback: string) => {
  const value: unknown = key in stored ? Reflect.get(stored, key) : undefined;
  return typeof value === "string" ? value : fallback;
};

// The workspace's agent profile with the legacy defaults for whatever it doesn't set.
export const agentProfileOf = (workspace: Workspace): AgentProfile => {
  const stored = "agentProfile" in workspace && typeof workspace.agentProfile === "object" && workspace.agentProfile !== null ? workspace.agentProfile : {};
  const notify: unknown = "notify" in stored ? stored.notify : true;
  return {
    name: textField(stored, "name", ""),
    label: textField(stored, "label", ""),
    description: textField(stored, "description", ""),
    language: textField(stored, "language", "auto"),
    notify: notify !== false,
    voice: textField(stored, "voice", "off"),
    voiceRate: Number("voiceRate" in stored ? stored.voiceRate : 1) || 1,
  };
};
