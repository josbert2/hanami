import { GEM_NAMES } from "@legacy-ui/agent-avatar.js";
import { useQuery } from "@tanstack/react-query";
import { workspacesQuery } from "@/api/queries";
import {
  CATEGORY_ORDER,
  MODEL_CHOICES,
  NEW_CATEGORY_VALUE,
  PROP_AVATAR_PX,
  SPARK_MIN_PERCENT,
  TOOL_CHOICES,
  USAGE_DAYS,
} from "../agents-constants";
import { usageQuery } from "../agents-queries";
import { useAgentsStore } from "../agents-store";
import type { Agent } from "../agents-types";
import { AvatarCanvas } from "../avatar-canvas";
import { useSaveAgent } from "../use-save-agent";
import { categoryOf } from "../utils/category-of";
import { plural } from "../utils/plural";
import { DocIcon } from "./doc-icon";
import { EditableText } from "./editable-text";
import { useDocData } from "./use-doc-data";

const EMPTY_WEEK = Array.from({ length: USAGE_DAYS }, () => 0);

const UsageValue = ({ agentId }: { agentId: string }) => {
  const usage = useQuery(usageQuery).data;
  if (!usage) return <span className="adoc-dim">Contando…</span>;
  if (!usage.ready) return <span className="adoc-dim">Contando las llamadas de la semana…</span>;
  const entry = usage.agents?.[agentId];
  const days = entry?.days ?? EMPTY_WEEK;
  const peak = Math.max(1, ...days);
  return (
    <>
      <span className="adoc-spark" aria-hidden="true">
        {days.map((count, index) => (
          <i
            key={index}
            className={index === USAGE_DAYS - 1 ? "is-today" : ""}
            style={{ height: `${Math.max(SPARK_MIN_PERCENT, Math.round((count / peak) * 100))}%` }}
          />
        ))}
      </span>
      <span className="adoc-tab-num">
        {entry?.total ? plural(entry.total, "llamada", "llamadas") : "Sin uso esta semana"}
      </span>
    </>
  );
};

export const DocProps = ({ agent }: { agent: Agent }) => {
  const { agents } = useDocData();
  const workspaces = useQuery(workspacesQuery).data ?? [];
  const openEditor = useAgentsStore((state) => state.openEditor);
  const saveAgent = useSaveAgent();
  const categories = [...new Set([...CATEGORY_ORDER, ...agents.map(categoryOf)])];
  const tools = agent.tools ?? [];
  const keywords = agent.triggers?.keywords ?? [];
  const scope =
    agent.scope === "workspaces"
      ? (agent.workspaceIds ?? [])
          .map((id) => workspaces.find((workspace) => workspace.id === id)?.name)
          .filter(Boolean)
          .join(", ") || "Ningún workspace"
      : "Global · todos los workspaces";
  const commitField = (field: "label" | "description", text: string) => {
    if (text !== (agent[field] ?? "")) void saveAgent(agent.id, { [field]: text });
  };
  const changeCategory = (value: string, select: HTMLSelectElement) => {
    const category =
      value === NEW_CATEGORY_VALUE ? (window.prompt("Nombre de la categoría") ?? "").trim() : value;
    if (!category) {
      select.value = categoryOf(agent);
      return;
    }
    void saveAgent(agent.id, { category });
  };

  return (
    <div className="adoc-props" role="list" aria-label="Propiedades">
      <div className="adoc-prop-k">
        <DocIcon name="label" />
        Etiqueta
      </div>
      <div className="adoc-prop-v">
        <EditableText
          className="adoc-inline"
          value={agent.label ?? ""}
          data-doc-field="label"
          data-placeholder="Visión, seguridad, copy…"
          isEnterBlur
          onCommit={(text) => commitField("label", text)}
        />
      </div>
      <div className="adoc-prop-k">
        <DocIcon name="folder" />
        Categoría
      </div>
      <div className="adoc-prop-v">
        <select
          className="adoc-select"
          data-doc-category=""
          aria-label="Categoría"
          value={categoryOf(agent)}
          onChange={(event) => changeCategory(event.currentTarget.value, event.currentTarget)}
        >
          {categories.map((category) => (
            <option value={category} key={category}>
              {category}
            </option>
          ))}
          <option value={NEW_CATEGORY_VALUE}>Nueva categoría…</option>
        </select>
      </div>
      <div className="adoc-prop-k">
        <DocIcon name="cpu" />
        Modelo
      </div>
      <div className="adoc-prop-v">
        <select
          className="adoc-select"
          data-doc-model=""
          aria-label="Modelo"
          value={agent.model ?? "inherit"}
          onChange={(event) => void saveAgent(agent.id, { model: event.currentTarget.value })}
        >
          {MODEL_CHOICES.map((choice) => (
            <option value={choice.value} key={choice.value}>
              {choice.value === "inherit" ? "Heredado del chat" : choice.label}
            </option>
          ))}
        </select>
      </div>
      <div className="adoc-prop-k">
        <DocIcon name="tool" />
        Herramientas
      </div>
      <div className="adoc-prop-v">
        {TOOL_CHOICES.map((choice) => (
          <button
            type="button"
            className="adoc-chip"
            data-doc-tool={choice.value}
            aria-pressed={tools.includes(choice.value)}
            title={choice.label}
            key={choice.value}
            onClick={() =>
              void saveAgent(agent.id, {
                tools: tools.includes(choice.value)
                  ? tools.filter((tool) => tool !== choice.value)
                  : [...tools, choice.value],
              })
            }
          >
            {choice.value}
          </button>
        ))}
      </div>
      <div className="adoc-prop-k">
        <DocIcon name="color" />
        Color
      </div>
      <div className="adoc-prop-v">
        <button
          type="button"
          className="adoc-link"
          data-doc-editor=""
          onClick={() => openEditor(agent.id)}
        >
          <AvatarCanvas avatar={agent.avatar} sizePx={PROP_AVATAR_PX} />
          {GEM_NAMES[agent.avatar?.color] ?? "Color propio"} · cambiar avatar
        </button>
      </div>
      <div className="adoc-prop-k">
        <DocIcon name="info" />
        Cuándo usarlo
      </div>
      <div className="adoc-prop-v">
        <EditableText
          className="adoc-inline is-wide"
          value={agent.description ?? ""}
          data-doc-field="description"
          data-placeholder="Claude lo llama cuando…"
          isEnterBlur
          onCommit={(text) => commitField("description", text)}
        />
      </div>
      <div className="adoc-prop-k">
        <DocIcon name="tag" />
        Se activa con
      </div>
      <div className="adoc-prop-v">
        {keywords.map((word) => (
          <span className="adoc-chip is-static" key={word}>
            {word}
          </span>
        ))}
        <button
          type="button"
          className="adoc-link is-dim"
          data-doc-editor=""
          onClick={() => openEditor(agent.id)}
        >
          {keywords.length ? "Editar" : "Agregar disparadores"}
        </button>
      </div>
      <div className="adoc-prop-k">
        <DocIcon name="global" />
        Alcance
      </div>
      <div className="adoc-prop-v">
        <button
          type="button"
          className="adoc-link"
          data-doc-editor=""
          onClick={() => openEditor(agent.id)}
        >
          {scope}
        </button>
      </div>
      <div className="adoc-prop-k">
        <DocIcon name="chart" />
        Uso, 7 días
      </div>
      <div className="adoc-prop-v">
        <UsageValue agentId={agent.id} />
      </div>
    </div>
  );
};
