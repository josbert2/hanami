import { CloseX } from "@/components/icons/close-x";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { useShallow } from "zustand/react/shallow";
import type { Workspace } from "@/api/types";
import { stopRun } from "@/api/stop-run";
import { notify } from "@/components/notify/notify";
import { AssistantMessage } from "@/components/thread/assistant-message";
import { LiveAnswer } from "@/components/thread/live-answer";
import { agentLibraryQuery } from "@/components/composer/composer-queries";
import { answerPermission, sessionItemsQuery } from "@/components/thread/thread-queries";
import { apiRequest } from "@/api/client";
import { useThreadStore } from "@/components/thread/thread-store";
import type { TextItem, ThreadItem, ToolItem } from "@/components/thread/thread-types";
import { StudioRunStatus } from "./studio-run-status";
import { readFileBase64 } from "@/components/composer/utils/read-file-base64";
import { escapeHtml } from "@/components/views/agents/utils/escape-html";
import { useRunsStore } from "@/live/runs-store";
import { ChevronIcon } from "@/components/composer/composer-icons";
import { AgentIcon, ImageIcon, MobbinIcon, PlusIcon, SendIcon, SkillIcon, StopIcon } from "./studio-icons";
import { StudioPicker, type StudioPickerOption } from "./studio-picker";
import { sendStudioChanges } from "./studio-queries";
import { usePins, useStudioStore } from "./studio-store";
import type { Studio } from "./studio-types";

const NO_ITEMS: ThreadItem[] = [];
// The server appends the estudio's housekeeping to every round (where the files are, skills, the library); the
// bubble shows only what you wrote. A session started on an existing estudio also opens with its intro.
const ROUND_TAIL = /\n+(?:Para esta ronda carga|Apóyate en el subagente|Los archivos están en)[\s\S]*$/;
const ROUND_INTRO = /^Eres el diseñador del Estudio[\s\S]*?\n\n(?=\S)/;
const ownWords = (text: string) => text.replace(ROUND_TAIL, "").replace(ROUND_INTRO, "").trim();

const DESIGN_SKILL = /design|ui|frontend|motion|baseline|accessib|huashu|mobile|tailwind|css|mockup/i;
// Rounds that lean on the design library (mobbin-clone-pro): picking one writes its ask into the box.
const MOBBIN_ASKS: (StudioPickerOption & { ask: string })[] = [
  { id: "referencias", label: "Buscar referencias", description: "Pantallas reales parecidas (search_screens) y aplicar lo mejor", ask: "Busca referencias reales en Mobbin con mcp__mobbin-pro__search_screens, míralas con get_screen y aplica lo mejor a los marcos." },
  { id: "flujo", label: "Seguir un flujo real", description: "Cómo resuelve el flujo una app real (get_flow)", ask: "Busca en Mobbin un flujo real parecido (mcp__mobbin-pro__get_flow) y ajusta los marcos a cómo lo resuelve." },
  { id: "iconos", label: "Revisar los iconos", description: "Todos del set elegido (search_icons + get_icon)", ask: "Revisa los iconos: que todos salgan del set elegido con mcp__mobbin-pro__search_icons y get_icon, con currentColor." },
  { id: "estilo", label: "Aplicar un estilo", description: "Tomar el estilo de una app de la biblioteca (style_prompt)", ask: "Elige en Mobbin un estilo que encaje (mcp__mobbin-pro__list_styles y style_prompt) y aplícalo sin perder la paleta." },
  { id: "variante", label: "Variante nueva", description: "Un archivo aparte, distinto a los que hay", ask: "Haz una variante nueva en un archivo aparte, distinta a las que hay, apoyada en una referencia de Mobbin." },
];
const AGENT_PREFIX = "agent:";
const ATTACH_IMAGE_ID = "attach:image";
const IMAGES_MAX = 6;
const SKILL_PREFIX = "skill:";
const COMPOSER_MAX_HEIGHT_PX = 160;

// The estudio's child session: what Claude answered, what it's doing now, and the box that sends the pinned changes.
export const StudioChat = ({ workspace, studio }: { workspace: Workspace; studio: Studio }) => {
  const creatingRunId = useStudioStore((state) => state.creatingRuns[studio.id]);
  // The latest run of the estudio's session (or of the run that is starting it), live or just finished.
  const run = useRunsStore((state) =>
    Object.values(state.studioRuns)
      .filter((candidate) => candidate.workspaceId === workspace.id && ((studio.sessionId && candidate.sessionId === studio.sessionId) || candidate.runId === creatingRunId))
      .sort((first, second) => (second.startedAt ?? 0) - (first.startedAt ?? 0))[0],
  );
  const key = studio.sessionId ?? (creatingRunId ? `run:${creatingRunId}` : null);
  const isLoaded = useThreadStore((state) => (studio.sessionId ? Boolean(state.loadedKeys[studio.sessionId]) : true));
  useQuery({ ...sessionItemsQuery(workspace.id, studio.sessionId ?? ""), enabled: Boolean(studio.sessionId && !isLoaded) });
  const items = useThreadStore((state) => (key ? (state.itemsByKey[key] ?? NO_ITEMS) : NO_ITEMS));
  const pins = usePins(studio.id);
  const [text, setText] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [isBriefOpen, setIsBriefOpen] = useState(false);
  const [roundSkills, setRoundSkills] = useState<string[]>(studio.config.skills);
  const [roundAgent, setRoundAgent] = useState(studio.config.agent);
  const agents = useQuery(agentLibraryQuery).data ?? [];
  const skills = useQuery({ queryKey: ["agents", "skills"], queryFn: ({ signal }) => apiRequest<{ name: string; description?: string }[]>("/agents/skills", { signal }).catch(() => []), staleTime: 5 * 60_000 }).data ?? [];
  const skillOptions: StudioPickerOption[] = [...skills]
    .sort((first, second) => Number(DESIGN_SKILL.test(second.name)) - Number(DESIGN_SKILL.test(first.name)) || first.name.localeCompare(second.name))
    .map((skill) => ({ id: skill.name, label: skill.name, description: skill.description, group: DESIGN_SKILL.test(skill.name) ? "De diseño" : "Otras" }));
  const agentOptions: StudioPickerOption[] = agents.map((agent) => ({ id: agent.name, label: agent.name, description: agent.description, group: agent.workspaceIds?.length ? "De este proyecto" : "Globales" })).sort((first, second) => (first.group ?? "").localeCompare(second.group ?? ""));
  const permissions = useRunsStore(useShallow((state) => Object.values(state.permissions).filter((permission) => permission.runId === run?.runId)));
  const listRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [images, setImages] = useState<{ id: string; file: File; url: string }[]>([]);
  const [isDropping, setIsDropping] = useState(false);
  const addImages = (files: File[]) => {
    const picked = files.filter((file) => file.type.startsWith("image/"));
    if (!picked.length) return false;
    setImages((current) => [...current, ...picked.map((file) => ({ id: crypto.randomUUID(), file, url: URL.createObjectURL(file) }))].slice(0, IMAGES_MAX));
    return true;
  };
  const removeImage = (imageId: string) =>
    setImages((current) => {
      const gone = current.find((image) => image.id === imageId);
      if (gone) URL.revokeObjectURL(gone.url);
      return current.filter((image) => image.id !== imageId);
    });
  // "+" holds both: the agent (one, picking it again clears it) and the skills (several, the menu stays open).
  const toolOptions: StudioPickerOption[] = [
    { id: ATTACH_IMAGE_ID, label: "Adjuntar imagen", description: "También puedes pegarla (Ctrl+V) o arrastrarla a la barra", icon: <ImageIcon />, group: "Adjuntar" },
    ...agentOptions.map((option) => ({ ...option, id: `${AGENT_PREFIX}${option.id}`, icon: <AgentIcon />, group: "Agente" })),
    ...skillOptions.map((option) => ({ ...option, id: `${SKILL_PREFIX}${option.id}`, icon: <SkillIcon />, group: option.group === "De diseño" ? "Skills de diseño" : "Otras skills" })),
  ];
  const pickTool = (optionId: string) => {
    if (optionId === ATTACH_IMAGE_ID) {
      fileInputRef.current?.click();
      return;
    }
    if (optionId.startsWith(AGENT_PREFIX)) {
      const agent = optionId.slice(AGENT_PREFIX.length);
      setRoundAgent(roundAgent === agent ? "" : agent);
      return;
    }
    const skill = optionId.slice(SKILL_PREFIX.length);
    setRoundSkills(roundSkills.includes(skill) ? roundSkills.filter((name) => name !== skill) : [...roundSkills, skill]);
  };
  const isWorking = run?.state === "working" || run?.state === "approval";

  const textItems = items.filter((item): item is TextItem => item.kind === "text");
  // The first user message is the long brief the server wrote; it's folded behind "Encargo".
  const firstUserId = textItems.find((item) => item.role === "user")?.id;
  // The steps of the latest round: the tools after the last message you sent.
  const lastUserIndex = items.findLastIndex((item) => item.kind === "text" && item.role === "user");
  const roundSteps = items.slice(lastUserIndex + 1).filter((item): item is ToolItem => item.kind === "tool");

  useEffect(() => {
    const textarea = textareaRef.current;
    if (!textarea) return;
    textarea.style.height = "auto";
    textarea.style.height = `${Math.min(COMPOSER_MAX_HEIGHT_PX, textarea.scrollHeight)}px`;
  }, [text]);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight });
  }, [items.length, run?.activity]);

  const readyPins = pins.filter((pin) => pin.note.trim());
  const send = async () => {
    if (isSending || isWorking || (!text.trim() && !readyPins.length && !images.length)) return;
    setIsSending(true);
    try {
      const sentImages = await Promise.all(images.map(async (image) => ({ mediaType: image.file.type, data: await readFileBase64(image.file) })));
      const sent = await sendStudioChanges(workspace.id, studio.id, { text: text.trim() || (sentImages.length ? "Mira la imagen" : ""), pins: readyPins, skills: roundSkills, agent: roundAgent, images: sentImages });
      useRunsStore.getState().receiveRun({ ...sent, sessionId: sent.sessionId ?? null });
      if (!studio.sessionId) useStudioStore.getState().rememberCreatingRun(studio.id, sent.runId);
      setText("");
      for (const image of images) URL.revokeObjectURL(image.url);
      setImages([]);
      for (const pin of readyPins) useStudioStore.getState().removePin(studio.id, pin.id);
    } catch (error) {
      notify({ kind: "error", title: "No se pudo enviar", body: error instanceof Error ? escapeHtml(error.message) : "" });
    } finally {
      setIsSending(false);
    }
  };

  return (
    <aside className="sx-chat">
      <div className="sx-chat-head">
        <span className="sx-label">Sesión del estudio</span>
      </div>
      {studio.brief && (
        <button type="button" className="sx-brief" aria-expanded={isBriefOpen} onClick={() => setIsBriefOpen(!isBriefOpen)}>
          <span className="sx-label">Contexto heredado</span>
          <span className={isBriefOpen ? "sx-brief-text is-open" : "sx-brief-text"}>{studio.brief}</span>
        </button>
      )}
      <div className="sx-chat-list" ref={listRef}>
        {textItems.map((item) =>
          item.role === "user" ? (
            <div key={item.id} className="sx-msg-user">
              {item.id === firstUserId && !studio.importedFrom && item.text.startsWith("Eres el diseñador del Estudio") && !ROUND_TAIL.test(item.text) ? <span className="sx-msg-muted">Encargo enviado: {studio.config.request}</span> : ownWords(item.text)}
              {item.images ? <span className="sx-msg-images">Con {item.images} imagen{item.images === 1 ? "" : "es"}</span> : null}
            </div>
          ) : (
            <AssistantMessage key={item.id} item={item} workspaceColor={workspace.color} sessionId={studio.sessionId} />
          ),
        )}
        {run && isWorking && <LiveAnswer runId={run.runId} workspaceColor={workspace.color} />}
        {run && <StudioRunStatus key={run.runId} run={run} steps={roundSteps} />}
        {!textItems.length && !run && <p className="sx-hint">{studio.importedFrom ? "Marca algo en el mockup o pide un cambio: con eso arranca su sesión." : "La sesión arranca en cuanto generas el estudio."}</p>}
      </div>
      {permissions.map((permission) => (
        <div key={permission.id} className="sx-permission">
          <span className="sx-label">Pide permiso</span>
          <span>{(permission as { summary?: string }).summary || permission.toolName}</span>
          <div className="sx-row">
            <span className="sx-spacer" />
            <button type="button" className="sx-button is-quiet" onClick={() => void answerPermission(permission.id, { choice: "deny" })}>
              No
            </button>
            <button type="button" className="sx-button is-primary is-quiet" onClick={() => void answerPermission(permission.id, { choice: "allow" })}>
              Permitir
            </button>
          </div>
        </div>
      ))}
      {pins.length > 0 && (
        <ol className="sx-pins">
          {pins.map((pin, index) => (
            <li key={pin.id} className={pin.note.trim() ? "" : "is-empty"}>
              <span className="sx-pin-dot is-static">{index + 1}</span>
              <span className="sx-pin-line">
                <span className="sx-pin-target">{studio.frames.find((frame) => frame.file === pin.file)?.label} · {pin.text || pin.selector}</span>
                <span>{pin.note.trim() || "Sin nota (no se envía)"}</span>
              </span>
              <button type="button" className="sx-icon-button" aria-label="Quitar marca" onClick={() => useStudioStore.getState().removePin(studio.id, pin.id)}>
                <CloseX />
              </button>
            </li>
          ))}
        </ol>
      )}
      {(roundSkills.length > 0 || roundAgent) && (
        <div className="sx-tokens">
          {roundAgent && (
            <span className="sx-token is-agent">
              <AgentIcon />
              {roundAgent}
              <button type="button" aria-label="Quitar el agente" onClick={() => setRoundAgent("")}>
                <CloseX />
              </button>
            </span>
          )}
          {roundSkills.map((skill) => (
            <span key={skill} className="sx-token">
              <SkillIcon />
              {skill}
              <button type="button" aria-label={`Quitar ${skill}`} onClick={() => setRoundSkills(roundSkills.filter((name) => name !== skill))}>
                <CloseX />
              </button>
            </span>
          ))}
        </div>
      )}
      {images.length > 0 && (
        <div className="sx-attachments">
          {images.map((image) => (
            <span key={image.id} className="sx-attachment">
              <img src={image.url} alt={image.file.name} />
              <button type="button" aria-label="Quitar la imagen" onClick={() => removeImage(image.id)}>
                <CloseX />
              </button>
            </span>
          ))}
        </div>
      )}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        multiple
        hidden
        onChange={(event) => {
          addImages([...(event.target.files ?? [])]);
          event.target.value = "";
        }}
      />
      <form
        className={`sx-composer${isDropping ? " is-dropping" : ""}`}
        onSubmit={(event) => {
          event.preventDefault();
          void send();
        }}
        onDragOver={(event) => {
          if ([...event.dataTransfer.items].some((item) => item.type.startsWith("image/"))) {
            event.preventDefault();
            setIsDropping(true);
          }
        }}
        onDragLeave={() => setIsDropping(false)}
        onDrop={(event) => {
          setIsDropping(false);
          if (addImages([...event.dataTransfer.files])) event.preventDefault();
        }}
      >
        <StudioPicker
          label="Agente y skills de esta ronda"
          title="Para esta ronda"
          placeholder=""
          searchable
          options={toolOptions}
          value=""
          onChange={() => {}}
          isChecked={(optionId) => (optionId.startsWith(AGENT_PREFIX) ? roundAgent === optionId.slice(AGENT_PREFIX.length) : roundSkills.includes(optionId.slice(SKILL_PREFIX.length)))}
          onPick={pickTool}
          keepOpen={(optionId) => optionId.startsWith(SKILL_PREFIX)}
          trigger={{ className: "sx-composer-plus", content: <PlusIcon /> }}
        />
        <textarea
          ref={textareaRef}
          className="sx-composer-input"
          rows={1}
          placeholder={readyPins.length ? `${readyPins.length} marca${readyPins.length === 1 ? "" : "s"} lista${readyPins.length === 1 ? "" : "s"}: agrega algo o envía` : "Pide un cambio…"}
          value={text}
          onChange={(event) => setText(event.target.value)}
          onPaste={(event) => {
            if (addImages([...event.clipboardData.files])) event.preventDefault();
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey) {
              event.preventDefault();
              void send();
            }
          }}
        />
        <StudioPicker
          label="Pedirle algo con Mobbin"
          title="Con mobbin-clone-pro"
          placeholder=""
          isAction
          searchable={false}
          options={MOBBIN_ASKS}
          value=""
          onChange={(picked) => {
            const ask = MOBBIN_ASKS.find((option) => option.id === picked)?.ask;
            if (ask) setText(text.trim() ? `${text.trim()}\n${ask}` : ask);
            textareaRef.current?.focus();
          }}
          trigger={{ className: "sx-composer-tool", content: <><MobbinIcon /><ChevronIcon /></> }}
        />
        {isWorking && run ? (
          <button type="button" className="sx-composer-send is-stop" aria-label="Detener" title="Detener" onClick={() => void stopRun(run.runId)}>
            <StopIcon />
          </button>
        ) : (
          <button type="submit" className="sx-composer-send" aria-label="Enviar" title="Enviar (Enter)" disabled={isSending || (!studio.sessionId && !studio.importedFrom && !studio.sessions.length) || (!text.trim() && !readyPins.length && !images.length)}>
            <SendIcon />
          </button>
        )}
      </form>
    </aside>
  );
};
