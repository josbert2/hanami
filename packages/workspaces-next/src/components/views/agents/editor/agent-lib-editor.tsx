import { CloseX } from "@/components/icons/close-x";
import {
  EMOTIONS,
  EMOTION_LABELS,
  GEMS,
  GEM_NAMES,
  SHAPES,
  SHAPE_LABELS,
} from "@legacy-ui/agent-avatar.js";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { workspacesQuery } from "@/api/queries";
import {
  ARC_FAR_EXTRA_PX,
  ARC_POSITIONS,
  CUSTOM_COLOR_FALLBACK,
  DEFAULT_SHAPE,
  DESCRIPTION_MAX_CHARS,
  EDITOR_AVATAR_CANVAS_PX,
  LABEL_MAX_CHARS,
  MODEL_CHOICES,
  NAME_MAX_CHARS,
  PROMPT_MAX_CHARS,
  TOOL_CHOICES,
  TRIGGER_CHOICES,
} from "../agents-constants";
import { agentLibraryQuery } from "../agents-queries";
import { useAgentsStore } from "../agents-store";
import type { Agent, AgentScope, TriggerList } from "../agents-types";
import { useAgentsWorkspaceId } from "../use-current-workspace";
import { useDeleteAgent } from "../use-agent-library-actions";
import { confirmDeleteAgent } from "../utils/confirm-delete-agent";
import { splitList } from "../utils/split-list";
import { FaceCanvas, ShapeCanvas } from "./editor-canvases";
import { useEditorAnimation } from "./use-editor-animation";
import { useEditorSave } from "./use-editor-save";

const shapeStyle = (index: number, selectedIndex: number) => {
  const offset = index - selectedIndex;
  const isFar = Math.abs(offset) >= ARC_POSITIONS.length;
  const [arcX, arcY] = ARC_POSITIONS[Math.min(Math.abs(offset), ARC_POSITIONS.length - 1)] ?? [
    0, 0,
  ];
  return {
    transform: `translate(${Math.sign(offset) * (isFar ? arcX + ARC_FAR_EXTRA_PX : arcX)}px, ${arcY}px)`,
    opacity: isFar ? "0" : "1",
  };
};

const EditorBody = ({ agent }: { agent: Agent }) => {
  const workspaces = useQuery(workspacesQuery).data ?? [];
  const workspaceId = useAgentsWorkspaceId();
  const closeEditor = useAgentsStore((state) => state.closeEditor);
  const deleteAgent = useDeleteAgent();
  const save = useEditorSave(agent.id);
  const [title, setTitle] = useState(agent.name);
  const avatarRef = useRef<HTMLCanvasElement>(null);
  const ringRef = useRef<HTMLDivElement>(null);
  const { changeFace, morphTo } = useEditorAnimation(agent.avatar, { avatarRef, ringRef });
  const selectedShape = SHAPES.indexOf(agent.avatar.shape ?? DEFAULT_SHAPE);
  const tools = agent.tools ?? [];
  const isScoped = agent.scope === "workspaces";

  const pickEmotion = (emotion: string) => {
    if (emotion === agent.avatar.emotion) return;
    changeFace(agent.avatar.emotion, emotion);
    save({ avatar: { ...agent.avatar, emotion } }, { isNow: true });
  };
  const pickShape = (shape: string) => {
    if (shape === agent.avatar.shape) return;
    morphTo(agent.avatar.shape, shape);
    save({ avatar: { ...agent.avatar, shape } }, { isNow: true });
  };
  const toggleTool = (tool: string) =>
    save({
      tools: tools.includes(tool) ? tools.filter((name) => name !== tool) : [...tools, tool],
    });
  const pickScope = (scope: AgentScope) => {
    const shouldPickHere =
      scope === "workspaces" && !(agent.workspaceIds ?? []).length && workspaceId;
    save(shouldPickHere ? { scope, workspaceIds: [workspaceId] } : { scope }, { isNow: true });
  };
  const toggleWorkspace = (id: string, isChecked: boolean) => {
    const ids = isChecked
      ? [...(agent.workspaceIds ?? []), id]
      : (agent.workspaceIds ?? []).filter((candidate) => candidate !== id);
    save(
      {
        workspaceIds: workspaces
          .map((workspace) => workspace.id)
          .filter((candidate) => ids.includes(candidate)),
      },
      { isNow: true },
    );
  };
  const saveTriggerList = (list: TriggerList, value: string) =>
    save({ triggers: { ...agent.triggers, [list]: splitList(value) } });
  const removeAgent = async () => {
    if (!(await confirmDeleteAgent(agent))) return;
    await deleteAgent.mutateAsync(agent.id);
    closeEditor();
  };

  return (
    <>
      <header className="ale-head">
        <h2>{title}</h2>
        <button
          type="button"
          className="agent-close"
          data-ale-close=""
          aria-label="Cerrar"
          onClick={closeEditor}
        >
          <CloseX />
        </button>
      </header>
      <div className="ale-scroll">
        <div className="ale-stage">
          <div className="ale-ring" id="ale-ring" ref={ringRef}>
            {EMOTIONS.map((emotion, index) => (
              <div className="ale-slot" data-index={index} key={emotion}>
                <div className="ale-upright">
                  <button
                    type="button"
                    className="ale-emotion"
                    data-ale-emotion={emotion}
                    aria-pressed={emotion === agent.avatar.emotion}
                    aria-label={EMOTION_LABELS[emotion]}
                    title={EMOTION_LABELS[emotion]}
                    onClick={() => pickEmotion(emotion)}
                  >
                    <FaceCanvas emotion={emotion} />
                  </button>
                </div>
              </div>
            ))}
          </div>
          <canvas
            className="ale-avatar"
            id="ale-avatar"
            ref={avatarRef}
            width={EDITOR_AVATAR_CANVAS_PX}
            height={EDITOR_AVATAR_CANVAS_PX}
            aria-label="Vista del agente"
          />
          <div className="ale-shapes" id="ale-shapes" tabIndex={0} aria-label="Forma">
            {SHAPES.map((shape, index) => (
              <button
                key={shape}
                type="button"
                className="ale-shape"
                data-ale-shape={shape}
                title={SHAPE_LABELS[shape]}
                aria-label={SHAPE_LABELS[shape]}
                aria-selected={index === selectedShape}
                style={shapeStyle(index, selectedShape)}
                onClick={() => pickShape(shape)}
              >
                <ShapeCanvas shape={shape} isSelected={shape === agent.avatar.shape} />
              </button>
            ))}
          </div>
        </div>
        <div className="ale-gems">
          {GEMS.map(([name, light, deep]) => (
            <button
              key={name}
              type="button"
              className="ale-gem"
              data-ale-color={name}
              aria-pressed={agent.avatar.color === name}
              aria-label={GEM_NAMES[name]}
              title={GEM_NAMES[name]}
              style={{
                background: `radial-gradient(circle closest-side, rgb(${light.join(",")}) 0%, rgb(${deep.join(",")}) 100%)`,
              }}
              onClick={() => save({ avatar: { ...agent.avatar, color: name } }, { isNow: true })}
            >
              <span className="g1" />
              <span className="g2" />
              <span className="g3" />
              <span className="g4" />
            </button>
          ))}
          <label className="ale-gem is-custom" title="Otro color">
            <input
              type="color"
              data-ale-custom=""
              defaultValue={
                /^#/.test(agent.avatar.color) ? agent.avatar.color : CUSTOM_COLOR_FALLBACK
              }
              aria-label="Otro color"
              onInput={(event) =>
                save({ avatar: { ...agent.avatar, color: event.currentTarget.value } })
              }
            />
          </label>
        </div>
        <div className="agent-card ale-card">
          <label className="agent-field">
            <span>Nombre</span>
            <input
              data-ale-field="name"
              maxLength={NAME_MAX_CHARS}
              defaultValue={agent.name}
              onInput={(event) => {
                setTitle(event.currentTarget.value || "Agente");
                save({ name: event.currentTarget.value });
              }}
            />
          </label>
          <label className="agent-field">
            <span>Etiqueta</span>
            <input
              data-ale-field="label"
              maxLength={LABEL_MAX_CHARS}
              defaultValue={agent.label ?? ""}
              placeholder="Visión, seguridad, copy…"
              onInput={(event) => save({ label: event.currentTarget.value })}
            />
          </label>
          <label className="agent-field is-tall">
            <span>Cuándo usarlo</span>
            <textarea
              data-ale-field="description"
              maxLength={DESCRIPTION_MAX_CHARS}
              rows={3}
              placeholder="Claude lo llama cuando…"
              defaultValue={agent.description ?? ""}
              onInput={(event) => save({ description: event.currentTarget.value })}
            />
          </label>
          <label className="agent-field is-tall">
            <span>Instrucciones</span>
            <textarea
              data-ale-field="prompt"
              maxLength={PROMPT_MAX_CHARS}
              rows={6}
              placeholder="Cómo trabaja y qué devuelve"
              defaultValue={agent.prompt ?? ""}
              onInput={(event) => save({ prompt: event.currentTarget.value })}
            />
          </label>
          <label className="agent-field">
            <span>Skills</span>
            <input
              data-ale-field="skills"
              defaultValue={(agent.skills ?? []).join(", ")}
              placeholder="frontend-design, systematic-debugging"
              onInput={(event) => save({ skills: splitList(event.currentTarget.value) })}
            />
          </label>
        </div>
        <div className="agent-card ale-card">
          <div className="ale-label">Herramientas</div>
          <div className="ale-chips">
            {TOOL_CHOICES.map((choice) => (
              <button
                key={choice.value}
                type="button"
                className="ale-chip"
                data-ale-tool={choice.value}
                aria-pressed={tools.includes(choice.value)}
                title={choice.value}
                onClick={() => toggleTool(choice.value)}
              >
                {choice.label}
              </button>
            ))}
          </div>
          <div className="ale-label">Modelo</div>
          <div className="agent-speed ale-models">
            {MODEL_CHOICES.map((choice) => (
              <button
                key={choice.value}
                type="button"
                role="radio"
                data-ale-model={choice.value}
                aria-checked={(agent.model ?? "inherit") === choice.value}
                onClick={() => save({ model: choice.value }, { isNow: true })}
              >
                {choice.label}
              </button>
            ))}
          </div>
        </div>
        <div className="agent-card ale-card">
          <div className="ale-label">Se llama solo cuando…</div>
          <div className="ale-chips">
            {TRIGGER_CHOICES.map((choice) => (
              <button
                key={choice.value}
                type="button"
                className="ale-chip"
                data-ale-trigger={choice.value}
                aria-pressed={Boolean(agent.triggers?.[choice.value])}
                onClick={() =>
                  save(
                    {
                      triggers: {
                        ...agent.triggers,
                        [choice.value]: !agent.triggers?.[choice.value],
                      },
                    },
                    { isNow: true },
                  )
                }
              >
                {choice.label}
              </button>
            ))}
          </div>
          <label className="agent-field">
            <span>Palabras</span>
            <input
              data-ale-trigger-list="keywords"
              defaultValue={(agent.triggers?.keywords ?? []).join(", ")}
              placeholder="test, seguridad, commit"
              onInput={(event) => saveTriggerList("keywords", event.currentTarget.value)}
            />
          </label>
          <label className="agent-field">
            <span>Tipos de archivo</span>
            <input
              data-ale-trigger-list="filePatterns"
              defaultValue={(agent.triggers?.filePatterns ?? []).join(", ")}
              placeholder="*.css, *.tsx"
              onInput={(event) => saveTriggerList("filePatterns", event.currentTarget.value)}
            />
          </label>
          <p className="settings-hint ale-trigger-hint">
            Además lo puedes llamar siempre con @{agent.id} en el composer.
          </p>
        </div>
        <div className="agent-card ale-card">
          <div className="ale-label">Alcance</div>
          <div className="agent-speed ale-scope">
            <button
              type="button"
              role="radio"
              data-ale-scope="global"
              aria-checked={!isScoped}
              onClick={() => pickScope("global")}
            >
              Global
            </button>
            <button
              type="button"
              role="radio"
              data-ale-scope="workspaces"
              aria-checked={isScoped}
              onClick={() => pickScope("workspaces")}
            >
              Solo en algunos workspaces
            </button>
          </div>
          <div className="ale-workspaces" hidden={!isScoped}>
            {workspaces.map((workspace) => (
              <label className="agent-ws" key={workspace.id}>
                <input
                  type="checkbox"
                  data-agent-ws={workspace.id}
                  checked={(agent.workspaceIds ?? []).includes(workspace.id)}
                  onChange={(event) => toggleWorkspace(workspace.id, event.currentTarget.checked)}
                />
                <span className="agent-ws-dot" style={{ background: workspace.color }} />
                {workspace.name}
              </label>
            ))}
          </div>
        </div>
        <div className="ale-foot">
          <button
            type="button"
            className="ale-delete"
            data-ale-delete=""
            onClick={() => void removeAgent()}
          >
            Borrar agente
          </button>
          <span className="settings-hint">
            Los cambios se guardan solos. Llega a Claude en la próxima sesión.
          </span>
        </div>
      </div>
    </>
  );
};

export const AgentLibEditor = () => {
  const editingId = useAgentsStore((state) => state.editingId);
  const closeEditor = useAgentsStore((state) => state.closeEditor);
  const agent = useQuery(agentLibraryQuery).data?.find((candidate) => candidate.id === editingId);

  const isOpen = Boolean(agent);
  useEffect(() => {
    if (!isOpen) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeEditor();
    };
    document.addEventListener("keydown", closeOnEscape);
    return () => document.removeEventListener("keydown", closeOnEscape);
  }, [isOpen, closeEditor]);

  return (
    <aside
      className="agent-lib-editor"
      id="agent-lib-editor"
      hidden={!agent}
      aria-label="Editar agente"
    >
      {agent ? <EditorBody key={agent.id} agent={agent} /> : null}
    </aside>
  );
};
