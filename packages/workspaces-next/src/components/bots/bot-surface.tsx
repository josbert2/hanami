import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { type CSSProperties, type ReactNode, useEffect, useState } from "react";
import { useShallow } from "zustand/react/shallow";
import { apiRequest } from "@/api/client";
import { sessionsQuery, workspacesQuery } from "@/api/queries";
import type { Workspace } from "@/api/types";
import { confirmAction } from "@/components/dialogs/confirm-dialog";
import type { SentRun } from "@/components/composer/composer-types";
import { composerActions } from "@/components/composer/composer-store";
import { useSidePanelStore } from "@/components/side-panel/side-panel-store";
import { useCurrentWorkspaceId } from "@/hooks/use-current-workspace";
import { useGoToView } from "@/hooks/use-go-to-view";
import { useRunsStore } from "@/live/runs-store";
import { formatWhen } from "@/utils/format-when";
import {
  ActivityIcon,
  AddIcon,
  BellIcon,
  BookIcon,
  ChatsIcon,
  ChevronIcon,
  CodeIcon,
  CloseIcon,
  CpuIcon,
  DocumentIcon,
  EyeIcon,
  FlashIcon,
  FolderIcon,
  HomeIcon,
  LinkIcon,
  MonitorIcon,
  MoonIcon,
  PeopleIcon,
  SendIcon,
  ShareIcon,
  ShieldIcon,
  SlidersIcon,
  SmileIcon,
  TaskIcon,
  TimerIcon,
  TrashIcon,
} from "./bot-icons";
import {
  BOT_DEFAULT_COLOR,
  type Bot,
  type BotAutomation,
  type BotPanelView,
  botImage,
  botsQuery,
  DEFAULT_AUTOMATIONS,
  DEFAULT_NOTIFICATIONS,
  isGroupRef,
  openBotPanel,
  useBotPanelStore,
} from "./bots-query";

// El panel de un bot (como en Orca): vive en el panel lateral, al lado del chat que estés mirando. Inicio (qué tiene
// en curso, sus automatizaciones y un compositor para pedirle algo), Conectores, Chats, Archivos y sus Ajustes.

const TABS: { id: Exclude<BotPanelView, "ajustes" | { file: string }>; label: string; Icon: () => ReactNode }[] = [
  { id: "inicio", label: "Inicio", Icon: HomeIcon },
  { id: "conectores", label: "Conectores", Icon: LinkIcon },
  { id: "chats", label: "Chats", Icon: ChatsIcon },
  { id: "archivos", label: "Archivos", Icon: FolderIcon },
  { id: "prompts", label: "Prompts", Icon: CodeIcon },
];

const AUTOMATION_ICONS: Record<BotAutomation["kind"], () => ReactNode> = { trigger: FlashIcon, look: EyeIcon, memory: MoonIcon, schedule: TimerIcon };
const STALE_OPTIONS = [1, 3, 5, 7, 14, 30];
const FILE_LABELS: Record<string, string> = { "BOT.md": "Alma", "MEMORIA.md": "Memoria", "CLAUDE.md": "Instrucciones" };
const MODEL_LABELS: Record<string, string> = { "claude-opus-5-5": "Opus 5.5", "claude-fable-5-1": "Fable 5.1", "claude-sonnet-5-5": "Sonnet 5.5", "claude-haiku-4-5": "Haiku 4.5" };
const ACCESS_LABELS: Record<string, string> = { ask: "Pide permiso", edits: "Acepta ediciones", sandbox: "Autónomo en sandbox", full: "Acceso total" };

const kbOf = (bytes: number) => (bytes < 1024 ? `${bytes} B` : `${Math.round(bytes / 1024)} KB`);

const Mascot = ({ bot, size }: { bot: Bot; size: number }) => (
  <span className="bot-panel-mascot" style={{ width: size, height: size, background: bot.color ?? BOT_DEFAULT_COLOR } as CSSProperties}>
    <img src={botImage(bot)} alt="" />
  </span>
);

const Switch = ({ label, isOn, onToggle }: { label: string; isOn: boolean; onToggle: () => void }) => (
  <button type="button" className="bot-panel-switch" role="switch" aria-checked={isOn} aria-label={label} onClick={onToggle}>
    <i />
  </button>
);

const Row = ({ Icon, title, detail, end, onClick }: { Icon: () => ReactNode; title: ReactNode; detail?: ReactNode; end?: ReactNode; onClick?: () => void }) => {
  const body = (
    <>
      <span className="bot-panel-row-icon">
        <Icon />
      </span>
      <span className="bot-panel-row-text">
        <strong>{title}</strong>
        {detail ? <em>{detail}</em> : null}
      </span>
      {end ?? (onClick ? <ChevronIcon /> : null)}
    </>
  );
  return onClick ? (
    <button type="button" className="bot-panel-row is-link" onClick={onClick}>
      {body}
    </button>
  ) : (
    <div className="bot-panel-row">{body}</div>
  );
};

// El panel es del chat del bot: al entrar a un bot se abre con ese bot, al volver a un workspace se cierra.
export const useBotPanelFollowsRoute = () => {
  const workspaceId = useCurrentWorkspaceId();
  const workspaces = useQuery(workspacesQuery);
  // La sala de un grupo no es un bot: no lleva panel.
  const ref = workspaces.data?.find((workspace) => workspace.id === workspaceId)?.bot;
  const botId = ref && !isGroupRef(ref) ? ref : undefined;
  const isLoaded = workspaces.isSuccess;
  useEffect(() => {
    if (!isLoaded) return;
    const panel = useSidePanelStore.getState();
    if (botId) {
      if (useBotPanelStore.getState().botId !== botId || panel.surface !== "bot" || !panel.isOpen) openBotPanel(botId);
    } else if (panel.surface === "bot") {
      panel.setSurface("menu");
      panel.setOpen(false);
    }
  }, [botId, isLoaded, workspaceId]);
};

export const BotSurface = ({ isActive }: { isActive: boolean }) => {
  useBotPanelFollowsRoute();
  const { botId, view, setView } = useBotPanelStore(useShallow((state) => ({ botId: state.botId, view: state.view, setView: state.setView })));
  const bots = useQuery({ ...botsQuery, enabled: isActive });
  const bot = bots.data?.bots.find((entry) => entry.id === botId);
  const isTab = typeof view === "string" && view !== "ajustes";

  return (
    <div className="surface-bot" id="surface-bot">
      {!bot ? (
        <p className="bot-panel-empty">{bots.isLoading ? "Cargando…" : "Elige un bot en la barra lateral."}</p>
      ) : (
        <>
          {isTab ? (
            <nav className="bot-panel-tabs" aria-label={`Panel de ${bot.name}`}>
              {TABS.map(({ id, label, Icon }) => (
                <button key={id} type="button" aria-current={view === id} onClick={() => setView(id)}>
                  <Icon />
                  {label}
                </button>
              ))}
              <button type="button" className="bot-panel-close" onClick={() => useSidePanelStore.getState().setOpen(false)} aria-label="Cerrar el panel del bot">
                <CloseIcon />
              </button>
            </nav>
          ) : null}
          <div className="bot-panel-body" key={typeof view === "string" ? view : view.file}>
            {view === "inicio" ? <BotHome bot={bot} /> : null}
            {view === "conectores" ? <BotConnectors bot={bot} /> : null}
            {view === "chats" ? <BotChats bot={bot} /> : null}
            {view === "archivos" ? <BotFiles bot={bot} /> : null}
            {view === "prompts" ? <BotPrompts bot={bot} /> : null}
            {view === "ajustes" ? <BotSettings bot={bot} /> : null}
            {typeof view === "object" ? <BotFile bot={bot} name={view.file} /> : null}
          </div>
        </>
      )}
    </div>
  );
};

// Guarda cambios del bot y refresca la lista (la fila de la barra lateral y este panel).
const usePatchBot = (bot: Bot) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (changes: Partial<Bot>) => apiRequest<{ bot: Bot }>(`/bots/${bot.id}`, { method: "PATCH", body: changes }),
    onMutate: (changes) => {
      queryClient.setQueryData(botsQuery.queryKey, (data) => (data ? { bots: data.bots.map((entry) => (entry.id === bot.id ? { ...entry, ...changes } : entry)) } : data));
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: botsQuery.queryKey }),
  });
};

// Abre el chat del bot (su workspace, creado si falta) y, si se pasa, una sesión.
const useOpenBotChat = (bot: Bot) => {
  const navigate = useNavigate();
  return async (sessionId?: string) => {
    const { workspaceId } = await apiRequest<{ workspaceId: string }>(`/bots/${bot.id}/abrir`, { method: "POST" });
    if (sessionId) await navigate({ to: "/w/$workspaceId/s/$sessionId", params: { workspaceId, sessionId } });
    else await navigate({ to: "/w/$workspaceId", params: { workspaceId } });
    return workspaceId;
  };
};

const BotHome = ({ bot }: { bot: Bot }) => {
  const setView = useBotPanelStore((state) => state.setView);
  const patch = usePatchBot(bot);
  const openChat = useOpenBotChat(bot);
  const live = useRunsStore(useShallow((state) => Object.values(state.runs).filter((run) => bot.workspaceId && run.workspaceId === bot.workspaceId && (run.state === "working" || run.state === "approval"))));
  const automations = bot.automations ?? DEFAULT_AUTOMATIONS;
  const [isAdding, setAdding] = useState(false);
  const [draft, setDraft] = useState({ name: "", when: "" });
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [isSending, setSending] = useState(false);

  const toggle = (id: string) => patch.mutate({ automations: automations.map((entry) => (entry.id === id ? { ...entry, active: !entry.active } : entry)) });
  const add = () => {
    if (!draft.name.trim()) return;
    patch.mutate({ automations: [...automations, { id: `propia-${Date.now()}`, kind: "schedule", name: draft.name.trim(), detail: "", when: draft.when.trim() || "A mano", active: true }] });
    setDraft({ name: "", when: "" });
    setAdding(false);
  };
  // Pedirle algo desde el panel: un chat nuevo del bot con ese mensaje, y la vista pasa a ese chat.
  const send = async () => {
    const message = text.trim();
    if (!message || isSending) return;
    setSending(true);
    setError("");
    try {
      const workspaceId = await openChat();
      const run = await apiRequest<SentRun>(`/workspaces/${workspaceId}/messages`, { method: "POST", body: { text: message, images: [], sessionId: null } });
      useRunsStore.getState().receiveRun({ ...run, sessionId: run.sessionId ?? null });
      composerActions().rememberViewedRun(run.workspaceId, run.runId);
      setText("");
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "No pude enviarlo");
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="bot-panel-home">
      <div className="bot-panel-scroll">
        <header className="bot-panel-head">
          <Mascot bot={bot} size={52} />
          <span className="bot-panel-head-text">
            <strong>{bot.name}</strong>
            <em>{bot.description || "Sin descripción todavía"}</em>
          </span>
          <button type="button" className="bot-panel-icon-btn" onClick={() => setView("ajustes")} aria-label="Ajustes del bot" data-tip="Ajustes">
            <SlidersIcon />
          </button>
          <button type="button" className="bot-panel-icon-btn" onClick={() => void openChat()} aria-label="Abrir su chat" data-tip="Abrir su chat">
            <ChatsIcon />
          </button>
        </header>
        {bot.active === false ? <p className="bot-panel-note">Está pausado: no responde ni corre automatizaciones. Actívalo en Ajustes.</p> : null}

        <p className="bot-panel-label">
          En curso <span>{live.length || ""}</span>
        </p>
        <div className="bot-panel-card">
          {live.length ? (
            live.map((run) => (
              <Row
                key={run.runId}
                Icon={TaskIcon}
                title={run.title || "Chat con el bot"}
                detail={run.activity || "Trabajando…"}
                end={<span className={`bot-panel-badge ${run.state === "approval" ? "is-wait" : "is-work"}`}>{run.state === "approval" ? "Te necesita" : "Trabajando"}</span>}
                onClick={() => void openChat(run.sessionId ?? undefined)}
              />
            ))
          ) : (
            <p className="bot-panel-card-empty">Nada en curso. Pídele algo abajo y aparece acá.</p>
          )}
        </div>

        <p className="bot-panel-label">
          Automatizaciones
          <button type="button" className="bot-panel-icon-btn is-small" onClick={() => setAdding(!isAdding)} aria-label="Nueva automatización" aria-expanded={isAdding}>
            <AddIcon />
          </button>
        </p>
        <div className="bot-panel-card">
          {automations.map((automation) => (
            <Row
              key={automation.id}
              Icon={AUTOMATION_ICONS[automation.kind]}
              title={automation.name}
              detail={automation.detail ? `${automation.when} · ${automation.detail}` : automation.when}
              end={
                <button type="button" className={`bot-panel-badge is-toggle${automation.active ? " is-on" : ""}`} onClick={() => toggle(automation.id)} aria-pressed={automation.active}>
                  {automation.active ? "Activa" : "Pausada"}
                </button>
              }
            />
          ))}
          {isAdding ? (
            <form
              className="bot-panel-add"
              onSubmit={(event) => {
                event.preventDefault();
                add();
              }}
            >
              <input autoFocus value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} placeholder="Qué hace (por ejemplo, Resumir el día)" aria-label="Qué hace" />
              <input value={draft.when} onChange={(event) => setDraft({ ...draft, when: event.target.value })} placeholder="Cuándo (por ejemplo, Cada día, 18:00)" aria-label="Cuándo" />
              <button type="submit" disabled={!draft.name.trim()}>
                Agregar
              </button>
            </form>
          ) : null}
        </div>
      </div>

      <form
        className="bot-panel-compose"
        onSubmit={(event) => {
          event.preventDefault();
          void send();
        }}
      >
        {error ? <p className="bot-panel-error">{error}</p> : null}
        <div className="bot-panel-compose-box">
          <input value={text} onChange={(event) => setText(event.target.value)} placeholder={`Pídele algo a ${bot.name}…`} aria-label={`Mensaje para ${bot.name}`} disabled={isSending} />
          <button type="submit" className="bot-panel-send" disabled={!text.trim() || isSending} aria-label="Enviar">
            <SendIcon />
          </button>
        </div>
      </form>
    </div>
  );
};

const BotConnectors = ({ bot }: { bot: Bot }) => {
  const goToView = useGoToView();
  return (
    <div className="bot-panel-scroll">
      <p className="bot-panel-label">Conectores</p>
      <div className="bot-panel-card">
        <Row Icon={LinkIcon} title="Los de Claude Code" detail={`${bot.name} usa los mismos conectores (MCP) que Claude Code en este equipo.`} />
        <Row Icon={SlidersIcon} title="Administrar conectores" detail="Ajustes → Integraciones" onClick={() => {
            void goToView("settings");
            window.setTimeout(() => document.querySelector<HTMLElement>('[data-settings-nav="integrations"]')?.click(), 300);
          }}
        />
      </div>
    </div>
  );
};

const BotChats = ({ bot }: { bot: Bot }) => {
  const openChat = useOpenBotChat(bot);
  const sessions = useQuery({ ...sessionsQuery(bot.workspaceId ?? ""), enabled: Boolean(bot.workspaceId) });
  const list = sessions.data ?? [];
  return (
    <div className="bot-panel-scroll">
      <p className="bot-panel-label">
        Chats <span>{list.length || ""}</span>
        <button type="button" className="bot-panel-icon-btn is-small" onClick={() => void openChat()} aria-label="Chat nuevo">
          <AddIcon />
        </button>
      </p>
      <div className="bot-panel-card">
        {list.length ? (
          list.map((session) => <Row key={session.sessionId} Icon={ChatsIcon} title={session.title || "Chat sin título"} detail={formatWhen(session.lastModified)} onClick={() => void openChat(session.sessionId)} />)
        ) : (
          <p className="bot-panel-card-empty">{sessions.isLoading ? "Cargando…" : `Todavía no hablaste con ${bot.name}.`}</p>
        )}
      </div>
    </div>
  );
};

interface BotFileEntry {
  name: string;
  isFolder: boolean;
  size: number;
  mtime: number;
  isEditable: boolean;
}

const BotFiles = ({ bot }: { bot: Bot }) => {
  const setView = useBotPanelStore((state) => state.setView);
  const files = useQuery({ queryKey: ["bots", bot.id, "archivos"], queryFn: () => apiRequest<{ files: BotFileEntry[] }>(`/bots/${bot.id}/archivos`) });
  return (
    <div className="bot-panel-scroll">
      <p className="bot-panel-label">
        Archivos <span>{bot.folder?.replace(/^\/home\/[^/]+/, "~")}</span>
      </p>
      <div className="bot-panel-card">
        {(files.data?.files ?? []).map((file) => (
          <Row
            key={file.name}
            Icon={file.isFolder ? FolderIcon : DocumentIcon}
            title={file.name}
            detail={`${FILE_LABELS[file.name] ? `${FILE_LABELS[file.name]} · ` : ""}${file.isFolder ? "Carpeta" : kbOf(file.size)} · ${formatWhen(file.mtime)}`}
            onClick={file.isEditable ? () => setView({ file: file.name }) : undefined}
          />
        ))}
        {files.isLoading ? <p className="bot-panel-card-empty">Cargando…</p> : null}
        {files.error ? <p className="bot-panel-card-empty">{files.error.message}</p> : null}
      </div>
    </div>
  );
};

// Leer y editar BOT.md, MEMORIA.md o CLAUDE.md: lo que el bot es y lo que aprendió.
const BotFile = ({ bot, name }: { bot: Bot; name: string }) => {
  const setView = useBotPanelStore((state) => state.setView);
  const queryClient = useQueryClient();
  const file = useQuery({ queryKey: ["bots", bot.id, "archivo", name], queryFn: () => apiRequest<{ text: string }>(`/bots/${bot.id}/archivos/${encodeURIComponent(name)}`) });
  const [text, setText] = useState<string | null>(null);
  useEffect(() => {
    if (file.data && text === null) setText(file.data.text);
  }, [file.data, text]);
  const save = useMutation({
    mutationFn: () => apiRequest(`/bots/${bot.id}/archivos/${encodeURIComponent(name)}`, { method: "PUT", body: { text } }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["bots", bot.id] });
      setView("archivos");
    },
  });
  const isChanged = text !== null && text !== file.data?.text;
  return (
    <div className="bot-panel-file">
      <header className="bot-panel-crumbs">
        <button type="button" onClick={() => setView("archivos")} aria-label="Volver a Archivos">
          <ChevronIcon />
        </button>
        <span>{bot.name} /</span>
        <strong>{FILE_LABELS[name] ?? name}</strong>
        <em>{name}</em>
      </header>
      <textarea value={text ?? ""} onChange={(event) => setText(event.target.value)} spellCheck={false} aria-label={name} placeholder={file.isLoading ? "Cargando…" : ""} />
      <div className="bot-panel-file-foot">
        {save.error ? <p className="bot-panel-error">{save.error.message}</p> : <span />}
        <button type="button" className="bot-panel-primary" disabled={!isChanged || save.isPending} onClick={() => save.mutate()}>
          {save.isPending ? "Guardando…" : "Guardar"}
        </button>
      </div>
    </div>
  );
};

interface BotPrompt {
  id: string;
  group: "Siempre" | "Automatizaciones" | "Habilidades";
  title: string;
  detail: string;
  file: string;
  text: string;
  isFromTemplate?: boolean;
}

const PROMPT_ICONS: Record<string, () => ReactNode> = { reglas: ShieldIcon, "primera-vez": SmileIcon, "mirar-alrededor": EyeIcon, "ordenar-memoria": MoonIcon };
const PROMPT_AUTOMATION_KIND: Record<string, BotAutomation["kind"]> = { "mirar-alrededor": "look", "ordenar-memoria": "memory" };

// Prompts: lo que el bot lee además de sus archivos (las reglas de Orca en español). Cada uno se abre para leerlo;
// las dos automatizaciones se pueden correr ahora.
const BotPrompts = ({ bot }: { bot: Bot }) => {
  const prompts = useQuery({ queryKey: ["bots", bot.id, "prompts"], queryFn: () => apiRequest<{ prompts: BotPrompt[] }>(`/bots/${bot.id}/prompts`) });
  const [openId, setOpenId] = useState<string | null>(null);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const automations = bot.automations ?? DEFAULT_AUTOMATIONS;
  const runNow = useMutation({
    mutationFn: (automationId: string) => apiRequest<{ workspaceId: string; sessionId: string | null }>(`/bots/${bot.id}/automatizaciones/${automationId}/correr`, { method: "POST" }),
    onSuccess: ({ workspaceId, sessionId }) => {
      void queryClient.invalidateQueries({ queryKey: botsQuery.queryKey });
      void (sessionId ? navigate({ to: "/w/$workspaceId/s/$sessionId", params: { workspaceId, sessionId } }) : navigate({ to: "/w/$workspaceId", params: { workspaceId } }));
    },
  });
  const groups = (["Siempre", "Automatizaciones", "Habilidades"] as const).map((group) => ({ group, items: prompts.data?.prompts.filter((prompt) => prompt.group === group) ?? [] }));
  return (
    <div className="bot-panel-scroll bot-panel-prompts">
      <p className="bot-panel-hint">Vienen de Orca. Workspaces los guarda en la carpeta del bot y los actualiza al abrirlo; lo tuyo va en Alma, Memoria e Instrucciones.</p>
      {prompts.isLoading ? <p className="bot-panel-card-empty">Cargando…</p> : null}
      {prompts.error ? <p className="bot-panel-error">{prompts.error.message}</p> : null}
      {groups.map(({ group, items }) =>
        items.length ? (
          <div key={group}>
            <p className="bot-panel-label">
              {group}
              <span>{items.length}</span>
            </p>
            <div className="bot-panel-card">
              {items.map((prompt) => {
                const isOpen = openId === prompt.id;
                const automation = automations.find((entry) => entry.kind === PROMPT_AUTOMATION_KIND[prompt.id]);
                return (
                  <div key={prompt.id} className={`bot-panel-prompt${isOpen ? " is-open" : ""}`}>
                    <button type="button" className="bot-panel-row is-link" onClick={() => setOpenId(isOpen ? null : prompt.id)} aria-expanded={isOpen}>
                      <span className="bot-panel-row-icon">{(PROMPT_ICONS[prompt.id] ?? DocumentIcon)()}</span>
                      <span className="bot-panel-row-text">
                        <strong>
                          {prompt.title}
                          {prompt.isFromTemplate ? <span className="bot-panel-badge">De su plantilla</span> : null}
                        </strong>
                        <em>{prompt.detail}</em>
                      </span>
                      <ChevronIcon />
                    </button>
                    {isOpen ? (
                      <div className="bot-panel-prompt-body">
                        <div className="bot-panel-prompt-meta">
                          <code>{prompt.file}</code>
                          {automation ? (
                            <>
                              <em>{automation.lastRunAt ? `Última vez ${new Date(automation.lastRunAt).toLocaleString("es", { dateStyle: "short", timeStyle: "short" })}` : `${automation.when} · todavía no corrió`}</em>
                              <button type="button" className="bot-panel-share" disabled={runNow.isPending} onClick={() => runNow.mutate(automation.id)}>
                                {runNow.isPending && runNow.variables === automation.id ? "Abriendo…" : "Correr ahora"}
                              </button>
                            </>
                          ) : null}
                        </div>
                        {runNow.error && automation && runNow.variables === automation.id ? <p className="bot-panel-error">{runNow.error.message}</p> : null}
                        <pre>{prompt.text}</pre>
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </div>
        ) : null,
      )}
    </div>
  );
};

const BotSettings = ({ bot }: { bot: Bot }) => {
  const setView = useBotPanelStore((state) => state.setView);
  const patch = usePatchBot(bot);
  const queryClient = useQueryClient();
  const workspaces = useQuery(workspacesQuery);
  // El resumen del servidor trae el modelo y los permisos del workspace del bot, aunque el tipo no los declare.
  const workspace = workspaces.data?.find((entry) => entry.id === bot.workspaceId) as (Workspace & { model?: string; access?: string }) | undefined;
  const automations = bot.automations ?? DEFAULT_AUTOMATIONS;
  const notifications = bot.notifications ?? DEFAULT_NOTIFICATIONS;
  const isActive = bot.active !== false;
  const folder = bot.folder?.replace(/^\/home\/[^/]+/, "~") ?? "";
  const closePanel = () => useSidePanelStore.getState().setOpen(false);

  const toggleAutomation = (kind: BotAutomation["kind"]) => patch.mutate({ automations: automations.map((entry) => (entry.kind === kind ? { ...entry, active: !entry.active } : entry)) });
  const automationOf = (kind: BotAutomation["kind"]) => automations.find((entry) => entry.kind === kind);
  const remove = async () => {
    const isConfirmed = await confirmAction({
      title: `¿Borrar a ${bot.name}?`,
      detail: `Sale de la barra y su chat se archiva. Su carpeta (${folder}, con su memoria) queda en el disco por si lo quieres recuperar.`,
      confirmLabel: "Borrar bot",
    });
    if (!isConfirmed) return;
    await apiRequest(`/bots/${bot.id}`, { method: "DELETE" });
    await queryClient.invalidateQueries({ queryKey: botsQuery.queryKey });
    await queryClient.invalidateQueries({ queryKey: workspacesQuery.queryKey });
    useBotPanelStore.setState({ botId: null, view: "inicio" });
    closePanel();
  };

  // Compartir: su ficha (nombre, qué hace, mascota, color) como JSON en el portapapeles, el formato de «Desde un link».
  const [isShared, setShared] = useState(false);
  const share = async () => {
    const card = { name: bot.name, description: bot.description ?? "", mascot: bot.mascot, color: bot.color ?? BOT_DEFAULT_COLOR };
    try {
      await navigator.clipboard.writeText(JSON.stringify(card, null, 2));
      setShared(true);
      window.setTimeout(() => setShared(false), 1600);
    } catch {}
  };
  const look = automationOf("look");
  const memory = automationOf("memory");
  return (
    <div className="bot-panel-settings">
      <header className="bot-panel-crumbs">
        <button type="button" onClick={() => setView("inicio")} aria-label="Volver al inicio del bot">
          <ChevronIcon />
        </button>
        <span>{bot.name} /</span>
        <strong>Ajustes</strong>
      </header>
      <div className="bot-panel-scroll">
        <div className="bot-panel-card bot-panel-id">
          <Mascot bot={bot} size={40} />
          <span className="bot-panel-head-text">
            <strong>{bot.name}</strong>
            <em>Claude Code · {isActive ? "Activo" : "Pausado"} · Este PC</em>
          </span>
          <button type="button" className="bot-panel-share" onClick={() => void share()} data-tip="Copia su ficha: otro equipo la abre con «Desde un link» o pegándola">
            <ShareIcon />
            {isShared ? "Copiado" : "Compartir…"}
          </button>
        </div>

        <p className="bot-panel-label">Agente</p>
        <div className="bot-panel-card">
          <Row Icon={CpuIcon} title="Agente y modelo" detail={`Claude Code · ${MODEL_LABELS[workspace?.model ?? ""] ?? "el de tus chats"}`} />
          <Row Icon={ShieldIcon} title="Permisos" detail={ACCESS_LABELS[workspace?.access ?? ""] ?? "Igual que tus chats"} />
          <Row Icon={MonitorIcon} title="Equipo" detail={`Este PC · ${folder}`} />
          <Row Icon={ActivityIcon} title="Activo" detail="Responde mensajes y corre automatizaciones." end={<Switch label="Activo" isOn={isActive} onToggle={() => patch.mutate({ active: !isActive })} />} />
        </div>

        <p className="bot-panel-label">Horario</p>
        <div className="bot-panel-card">
          {look ? <Row Icon={EyeIcon} title="Mirar alrededor" detail={look.when} end={<Switch label="Mirar alrededor" isOn={look.active} onToggle={() => toggleAutomation("look")} />} /> : null}
          {memory ? <Row Icon={MoonIcon} title="Ordenar la memoria" detail={memory.when} end={<Switch label="Ordenar la memoria" isOn={memory.active} onToggle={() => toggleAutomation("memory")} />} /> : null}
        </div>
        <p className="bot-panel-hint">Las automatizaciones están en Inicio › Automatizaciones.</p>

        <p className="bot-panel-label">Pendientes</p>
        <div className="bot-panel-card">
          <Row
            Icon={TimerIcon}
            title="Marcar como viejos después de"
            detail="Sin actividad por este tiempo."
            end={
              <select className="bot-panel-select" value={bot.staleDays ?? 5} onChange={(event) => patch.mutate({ staleDays: Number(event.target.value) })} aria-label="Días sin actividad">
                {STALE_OPTIONS.map((days) => (
                  <option key={days} value={days}>
                    {days} {days === 1 ? "día" : "días"}
                  </option>
                ))}
              </select>
            }
          />
        </div>

        <p className="bot-panel-label">Alma y memoria</p>
        <div className="bot-panel-card">
          <Row Icon={SmileIcon} title="Alma" detail="BOT.md" onClick={() => setView({ file: "BOT.md" })} />
          <Row Icon={BookIcon} title="Memoria" detail="MEMORIA.md" onClick={() => setView({ file: "MEMORIA.md" })} />
          <Row Icon={DocumentIcon} title="Instrucciones" detail="CLAUDE.md" onClick={() => setView({ file: "CLAUDE.md" })} />
          <Row Icon={CodeIcon} title="Prompts" detail="Reglas, primera vez, automatizaciones y habilidades" onClick={() => setView("prompts")} />
        </div>

        <p className="bot-panel-label">Acceso</p>
        <div className="bot-panel-card">
          <Row Icon={LinkIcon} title="Conectores" detail="Los de Claude Code" onClick={() => setView("conectores")} />
          <Row Icon={PeopleIcon} title="Quién puede pedirle" detail="Solo tú" />
        </div>

        <p className="bot-panel-label">Notificaciones</p>
        <div className="bot-panel-card">
          <Row Icon={BellIcon} title="Necesita permiso" detail="Cuando el bot necesita tu aprobación." end={<Switch label="Necesita permiso" isOn={notifications.permission} onToggle={() => patch.mutate({ notifications: { ...notifications, permission: !notifications.permission } })} />} />
          <Row Icon={BellIcon} title="Tarea lista" detail="Cuando termina un chat o una automatización." end={<Switch label="Tarea lista" isOn={notifications.done} onToggle={() => patch.mutate({ notifications: { ...notifications, done: !notifications.done } })} />} />
          <Row Icon={BellIcon} title="No pudo terminar" detail="Cuando una automatización falla." end={<Switch label="No pudo terminar" isOn={notifications.failed} onToggle={() => patch.mutate({ notifications: { ...notifications, failed: !notifications.failed } })} />} />
        </div>

        <button type="button" className="bot-panel-delete" onClick={() => void remove()}>
          <TrashIcon />
          Borrar bot…
        </button>
      </div>
    </div>
  );
};
