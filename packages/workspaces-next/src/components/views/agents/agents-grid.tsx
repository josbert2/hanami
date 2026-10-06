import { useQuery } from "@tanstack/react-query";
import { workspacesQuery } from "@/api/queries";
import { AgentCard } from "./agent-card";
import { useAgentsStore } from "./agents-store";
import type { Agent } from "./agents-types";
import { useCallAgent } from "./use-call-agent";
import { agentAppliesHere } from "./utils/agent-applies-here";

interface AgentsGridProps {
  shown: Agent[];
  workspaceId: string | null;
  isHidden: boolean;
}

export const AgentsGrid = ({ shown, workspaceId, isHidden }: AgentsGridProps) => {
  const workspaces = useQuery(workspacesQuery).data ?? [];
  const openEditor = useAgentsStore((state) => state.openEditor);
  const callAgent = useCallAgent();
  const scopeLabel = (agent: Agent) =>
    agent.scope === "workspaces"
      ? (agent.workspaceIds ?? [])
          .map((id) => workspaces.find((workspace) => workspace.id === id)?.name)
          .filter(Boolean)
          .join(", ") || "Ningún workspace"
      : "Global";
  return (
    <div className="agents-grid" id="agents-grid" hidden={isHidden}>
      {shown.length ? (
        shown.map((agent) => (
          <AgentCard
            key={agent.id}
            agent={agent}
            scopeLabel={scopeLabel(agent)}
            appliesHere={agentAppliesHere(agent, workspaceId)}
            onCall={callAgent}
            onEdit={openEditor}
          />
        ))
      ) : (
        <p className="gh-none">No hay agentes acá. Crea uno con «Nuevo agente».</p>
      )}
    </div>
  );
};
