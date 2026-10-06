import type { Agent } from "../agents-types";

export const agentAppliesHere = (agent: Agent, workspaceId: string | null) =>
  agent.scope !== "workspaces" || (agent.workspaceIds ?? []).includes(workspaceId ?? "");
