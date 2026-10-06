import type { Workspace } from "@/api/types";

// The workspace's agent profile (Ajustes → Agente): `notify: false` silences its notices.
export const isAgentNotifying = (workspace: Workspace | undefined) => {
  const profile = workspace && "agentProfile" in workspace && typeof workspace.agentProfile === "object" && workspace.agentProfile !== null ? workspace.agentProfile : {};
  return !("notify" in profile) || profile.notify !== false;
};
