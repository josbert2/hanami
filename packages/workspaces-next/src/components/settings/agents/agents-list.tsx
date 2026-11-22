import { useQuery } from "@tanstack/react-query";
import "@/styles/settings-skills.css";
import { useGoToView } from "@/hooks/use-go-to-view";
import { agentLibraryQuery } from "@/components/views/agents/agents-queries";
import { useAgentsStore } from "@/components/views/agents/agents-store";

// Ajustes → Agentes: every agent as a plain list; a row opens its page in the Agentes view.
export const AgentsList = () => {
  const agents = useQuery(agentLibraryQuery);
  const select = useAgentsStore((state) => state.select);
  const goToView = useGoToView();

  if (agents.isPending || !agents.data?.length) {
    return (
      <div className="settings-card">
        <div className="settings-row">
          <span className="settings-hint">{agents.isPending ? "Cargando agentes…" : "Todavía no hay agentes."}</span>
        </div>
      </div>
    );
  }

  return (
    <div className="settings-card" id="settings-agents">
      {agents.data.map((agent) => (
        <button
          type="button"
          className="settings-row settings-skill settings-agent"
          key={agent.id}
          onClick={() => {
            select(agent.id);
            void goToView("agents");
          }}
        >
          <div>
            <div className="settings-label">
              {agent.name}
              {agent.label ? (
                <>
                  {" "}
                  <span className="settings-tag">{agent.label}</span>
                </>
              ) : null}
            </div>
            {agent.description ? <div className="settings-hint settings-skill-desc">{agent.description}</div> : null}
          </div>
          {agent.model ? <code className="settings-hint settings-skill-path">{agent.model}</code> : null}
        </button>
      ))}
    </div>
  );
};
