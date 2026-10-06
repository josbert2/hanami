import { useQuery } from "@tanstack/react-query";
import { useEffect } from "react";
import { AgentLibEditor } from "./editor/agent-lib-editor";
import { AgentDoc } from "./doc/agent-doc";
import { AgentsGrid } from "./agents-grid";
import { agentLibraryQuery, refreshAgentData, USAGE_KEY } from "./agents-queries";
import { useAgentsStore } from "./agents-store";
import type { AgentsMode, AgentsTab } from "./agents-types";
import { ConfirmHost } from "./confirm-dialog";
import { useAgentsWorkspaceId } from "./use-current-workspace";
import { useCreateAgent, useRestoreAgents } from "./use-agent-library-actions";
import { agentAppliesHere } from "./utils/agent-applies-here";
import { queryClient } from "@/query-client";

const MODES: { value: AgentsMode; label: string }[] = [
  { value: "doc", label: "Documento" },
  { value: "cards", label: "Tarjetas" },
];

export const AgentsView = () => {
  const list = useQuery(agentLibraryQuery).data ?? [];
  const workspaceId = useAgentsWorkspaceId();
  const tab = useAgentsStore((state) => state.tab);
  const mode = useAgentsStore((state) => state.mode);
  const setTab = useAgentsStore((state) => state.setTab);
  const setMode = useAgentsStore((state) => state.setMode);
  const createAgent = useCreateAgent();
  const restoreAgents = useRestoreAgents();

  useEffect(() => {
    void refreshAgentData();
    void queryClient.invalidateQueries({ queryKey: USAGE_KEY });
  }, []);

  const here = list.filter((agent) => agentAppliesHere(agent, workspaceId));
  const globals = list.filter((agent) => agent.scope !== "workspaces");
  const tabs: { value: AgentsTab; label: string; count: number }[] = [
    { value: "all", label: "Todos", count: list.length },
    { value: "global", label: "Globales", count: globals.length },
    { value: "here", label: "En este workspace", count: here.length },
  ];
  const shown = tab === "global" ? globals : tab === "here" ? here : list;
  const isDoc = mode === "doc";

  return (
    <>
      <section className={isDoc ? "agents-view is-doc" : "agents-view"} id="agents-view">
        <header className="agents-header">
          <div>
            <h1>Agentes</h1>
            <p>
              Subagentes que Claude puede llamar solo o cuando escribes <code>@nombre</code> en el
              composer. Cada uno con su rol, herramientas, modelo y alcance.
            </p>
          </div>
          <div className="agents-actions">
            <div
              className="mockup-scope agents-mode"
              role="tablist"
              aria-label="Cómo ver los agentes"
            >
              {MODES.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  role="tab"
                  data-agents-mode={option.value}
                  aria-selected={mode === option.value}
                  onClick={() => setMode(option.value)}
                >
                  {option.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              className="gh-fix is-quiet"
              id="agents-restore"
              title="Vuelve a traer los de fábrica que borraste"
              onClick={() => restoreAgents.mutate()}
            >
              Restaurar los de fábrica
            </button>
            <button
              type="button"
              className="gh-fix"
              id="agents-new"
              onClick={() => createAgent.mutate()}
            >
              Nuevo agente
            </button>
          </div>
        </header>
        <div className="mockup-scope" id="agents-tabs" role="tablist">
          {tabs.map((option) => (
            <button
              key={option.value}
              type="button"
              role="tab"
              data-agents-tab={option.value}
              aria-selected={tab === option.value}
              onClick={() => setTab(option.value)}
            >
              {option.label}
              <span className="tab-count">{option.count}</span>
            </button>
          ))}
        </div>
        <AgentsGrid shown={shown} workspaceId={workspaceId} isHidden={isDoc} />
        <AgentDoc shown={shown} isHidden={!isDoc} />
      </section>
      <AgentLibEditor />
      <ConfirmHost />
    </>
  );
};
