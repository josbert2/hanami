import { useQuery } from "@tanstack/react-query";
import { memo } from "react";
import { MENTOR_ID, TREE_AVATAR_PX } from "../agents-constants";
import { usageQuery } from "../agents-queries";
import { useAgentsStore } from "../agents-store";
import type { Agent, AgentsUsage, MentorState } from "../agents-types";
import { AvatarCanvas } from "../avatar-canvas";
import { useCreateAgent } from "../use-agent-library-actions";
import { categoryOf } from "../utils/category-of";
import { categoryRank } from "../utils/category-rank";
import { pendingOf } from "../utils/pending-of";
import { plural } from "../utils/plural";
import { whenLabel } from "../utils/when-label";
import { DocIcon } from "./doc-icon";
import { useDocData } from "./use-doc-data";
import { useSelectAgent } from "./use-select-agent";

interface TreeItemProps {
  agent: Agent;
  isCurrent: boolean;
  pending: number;
  usage: AgentsUsage | undefined;
  onSelect: (agentId: string) => void;
}

const TreeItem = memo(({ agent, isCurrent, pending, usage, onSelect }: TreeItemProps) => {
  const isUsed = (usage?.agents?.[agent.id]?.total ?? 0) > 0;
  return (
    <button
      type="button"
      className="adoc-tree-item"
      data-doc-select={agent.id}
      aria-current={isCurrent ? "page" : "false"}
      onClick={() => onSelect(agent.id)}
    >
      <AvatarCanvas avatar={agent.avatar} sizePx={TREE_AVATAR_PX} className="adoc-tree-av" />
      <span className="adoc-tree-name">{agent.name}</span>
      {pending ? (
        <span className="adoc-badge" aria-label={plural(pending, "sugerencia", "sugerencias")}>
          {pending}
        </span>
      ) : usage?.ready ? (
        <span
          className={isUsed ? "adoc-state is-active" : "adoc-state"}
          aria-label={isUsed ? "Usado esta semana" : "Sin uso esta semana"}
        />
      ) : null}
    </button>
  );
});

const mentorLine = (mentor: MentorState | null) => {
  if (!mentor) return "";
  if (mentor.running) return "Analizando sesiones…";
  if (!mentor.config.enabled) return "Apagado";
  return mentor.lastReport ? `Corrió ${whenLabel(mentor.lastReport.at)}` : "Prendido, aún no corre";
};

export const DocTree = ({ shown, selectedId }: { shown: Agent[]; selectedId: string }) => {
  const { agents, suggestions, mentor } = useDocData();
  const usage = useQuery(usageQuery).data;
  const query = useAgentsStore((state) => state.query);
  const collapsed = useAgentsStore((state) => state.collapsed);
  const setQuery = useAgentsStore((state) => state.setQuery);
  const toggleGroup = useAgentsStore((state) => state.toggleGroup);
  const createAgent = useCreateAgent();
  const selectAgent = useSelectAgent();
  const needle = query.trim().toLowerCase();
  const matches = shown.filter(
    (agent) =>
      !needle || `${agent.name} ${agent.label ?? ""} ${agent.id}`.toLowerCase().includes(needle),
  );
  const groups = new Map<string, Agent[]>();
  for (const agent of matches)
    groups.set(categoryOf(agent), [...(groups.get(categoryOf(agent)) ?? []), agent]);
  const order = [...groups.keys()].sort(
    (first, second) => categoryRank(first) - categoryRank(second) || first.localeCompare(second),
  );
  const pendingTotal = pendingOf(suggestions).length;

  return (
    <nav className="adoc-tree" aria-label="Agentes">
      <div className="adoc-tree-head">
        <h2>
          Agentes <span className="adoc-num">{agents.length}</span>
        </h2>
        <button
          type="button"
          className="adoc-icon"
          data-doc-new=""
          aria-label="Nuevo agente"
          title="Nuevo agente"
          onClick={() => createAgent.mutate()}
        >
          <DocIcon name="add" />
        </button>
      </div>
      <label className="adoc-search">
        <DocIcon name="search" />
        <input
          type="search"
          data-doc-search=""
          placeholder="Buscar agente"
          value={query}
          aria-label="Buscar agente"
          onChange={(event) => setQuery(event.currentTarget.value)}
        />
      </label>
      <button
        type="button"
        className="adoc-pinned"
        data-doc-select={MENTOR_ID}
        aria-current={selectedId === MENTOR_ID ? "page" : "false"}
        onClick={() => selectAgent(MENTOR_ID)}
      >
        <span className="adoc-mentor-av">
          <DocIcon name="magic" />
        </span>
        <span className="adoc-pinned-text">
          <b>Mentor</b>
          <small>{mentorLine(mentor)}</small>
        </span>
        {pendingTotal ? (
          <span
            className="adoc-badge"
            aria-label={plural(pendingTotal, "sugerencia", "sugerencias")}
          >
            {pendingTotal}
          </span>
        ) : null}
      </button>
      <div className="adoc-tree-list">
        {order.length ? (
          order.map((category) => {
            const members = groups.get(category) ?? [];
            const isOpen = Boolean(needle) || !collapsed.includes(category);
            return (
              <div className="adoc-group" key={category}>
                <button
                  type="button"
                  className="adoc-group-title"
                  data-doc-group={category}
                  aria-expanded={isOpen}
                  onClick={() => toggleGroup(category)}
                >
                  <DocIcon name={isOpen ? "chevD" : "chevR"} extra="sm" />
                  {category}
                  <span className="adoc-num">{members.length}</span>
                </button>
                {isOpen
                  ? members.map((agent) => (
                      <TreeItem
                        key={agent.id}
                        agent={agent}
                        isCurrent={selectedId === agent.id}
                        pending={pendingOf(suggestions, agent.id).length}
                        usage={usage}
                        onSelect={selectAgent}
                      />
                    ))
                  : null}
              </div>
            );
          })
        ) : (
          <p className="adoc-tree-none">Ningún agente con «{query}».</p>
        )}
      </div>
      <div className="adoc-legend">
        <span>
          <span className="adoc-state is-active" />
          Usado en los últimos 7 días
        </span>
        <span>
          <span className="adoc-state" />
          Sin uso esta semana
        </span>
        <span>
          <span className="adoc-badge is-dot" />
          Tiene mejoras por revisar
        </span>
      </div>
    </nav>
  );
};
