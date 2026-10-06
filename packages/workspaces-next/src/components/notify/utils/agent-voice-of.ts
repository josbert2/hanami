import type { Workspace } from "@/api/types";
import type { AgentVoice } from "../notify-types";

const textOr = (value: unknown, fallback: string) => (typeof value === "string" && value ? value : fallback);

// The workspace's agent profile (Ajustes → Agente): which voice reads its answers, how fast and in what language.
export const agentVoiceOf = (workspace: Workspace | undefined): AgentVoice => {
  const profile = workspace && "agentProfile" in workspace && typeof workspace.agentProfile === "object" && workspace.agentProfile !== null ? workspace.agentProfile : {};
  return {
    voice: textOr("voice" in profile ? profile.voice : undefined, "off"),
    voiceRate: Number("voiceRate" in profile ? profile.voiceRate : 1) || 1,
    language: textOr("language" in profile ? profile.language : undefined, "auto"),
  };
};
