import { useAgentsStore } from "../agents-store";
import { PAGE_AVATAR_PX } from "../agents-constants";
import type { Agent } from "../agents-types";
import { AvatarCanvas } from "../avatar-canvas";
import { useDeleteAgent } from "../use-agent-library-actions";
import { useCallAgent } from "../use-call-agent";
import { useSaveAgent } from "../use-save-agent";
import { categoryOf } from "../utils/category-of";
import { confirmDeleteAgent } from "../utils/confirm-delete-agent";
import { pendingOf } from "../utils/pending-of";
import { DocExamples } from "./doc-examples";
import { DocHistory } from "./doc-history";
import { DocIcon } from "./doc-icon";
import { DocInstructions } from "./doc-instructions";
import { DocMemory } from "./doc-memory";
import { DocProps } from "./doc-props";
import { DocSkills } from "./doc-skills";
import { DocSummary } from "./doc-summary";
import { EditableText } from "./editable-text";
import { useDocData } from "./use-doc-data";
import { useSelectAgent } from "./use-select-agent";

export const AgentPage = ({
  agent,
  firstShownId,
}: {
  agent: Agent;
  firstShownId: string | undefined;
}) => {
  const { suggestions } = useDocData();
  const saveState = useAgentsStore((state) => state.saveState);
  const openEditor = useAgentsStore((state) => state.openEditor);
  const selectAgent = useSelectAgent(firstShownId);
  const callAgent = useCallAgent();
  const saveAgent = useSaveAgent();
  const deleteAgent = useDeleteAgent();
  const pending = pendingOf(suggestions, agent.id);

  const removeAgent = async () => {
    if (!(await confirmDeleteAgent(agent))) return;
    await deleteAgent.mutateAsync(agent.id);
    selectAgent("");
  };
  const commitName = (text: string, element: HTMLElement) => {
    if (!text) element.textContent = agent.name;
    else if (text !== agent.name) void saveAgent(agent.id, { name: text });
  };

  return (
    <>
      <div className="adoc-bar">
        <button
          type="button"
          className="adoc-crumb"
          data-doc-select=""
          onClick={() => selectAgent("")}
        >
          Agentes
        </button>
        <span className="adoc-sep">/</span>
        <span>{categoryOf(agent)}</span>
        <span className="adoc-sep">/</span>
        <span className="adoc-cur">{agent.name}</span>
        <span className="adoc-right">
          <span className="adoc-dim" data-doc-save-state="">
            {saveState}
          </span>
          <button
            type="button"
            className="gh-fix is-quiet"
            data-doc-use=""
            onClick={() => callAgent(agent.id)}
          >
            Llamar con @{agent.id}
          </button>
          <button
            type="button"
            className="adoc-icon is-danger"
            data-doc-delete=""
            aria-label="Borrar agente"
            title="Borrar agente"
            onClick={() => void removeAgent()}
          >
            <DocIcon name="trash" />
          </button>
        </span>
      </div>
      <div className="adoc-inner">
        <button
          type="button"
          className="adoc-avatar"
          data-doc-editor=""
          aria-label="Cambiar avatar"
          onClick={() => openEditor(agent.id)}
        >
          <AvatarCanvas avatar={agent.avatar} sizePx={PAGE_AVATAR_PX} />
        </button>
        <EditableText
          as="h1"
          className="adoc-title"
          value={agent.name}
          data-doc-field="name"
          aria-label="Nombre del agente"
          isEnterBlur
          onCommit={commitName}
        />
        <p className="adoc-sub">
          {agent.label || "Sin etiqueta"} · {agent.builtin ? "de fábrica" : "creado por ti"}
        </p>
        <DocSummary agentId={agent.id} pending={pending} />
        <DocProps agent={agent} />
        <DocInstructions agent={agent} pending={pending} />
        <DocMemory agent={agent} />
        <DocSkills agent={agent} />
        <DocExamples agent={agent} />
        <DocHistory agent={agent} />
      </div>
    </>
  );
};
