import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { type CSSProperties, type ReactNode, lazy, Suspense, useEffect, useRef, useState } from "react";
import { useShallow } from "zustand/react/shallow";
import { apiRequest } from "@/api/client";
import { sessionsQuery, syncStatusQuery, workspacesQuery } from "@/api/queries";
import type { SyncStatus, Workspace } from "@/api/types";
import { confirmAction } from "@/components/dialogs/confirm-dialog";
import type { SentRun } from "@/components/composer/composer-types";
import { composerActions } from "@/components/composer/composer-store";
import { useSidePanelStore } from "@/components/side-panel/side-panel-store";
import { useCurrentWorkspaceId } from "@/hooks/use-current-workspace";
import { useRunsStore } from "@/live/runs-store";
import { BOT_APPS, type BotConnector, botConnectorsKey, type BotConnectorsResponse, connectorLine, dropLoginTab, openLoginTab, takeLoginTab } from "./bot-apps";
import { AppLogo, BotAppsDialog } from "./bot-apps-dialog";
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
  TickIcon,
} from "./bot-icons";
import {
  BOT_DEFAULT_COLOR,
  type Bot,
  type BotAutomation,
  type BotPanelView,
  
  botsQuery,
  DEFAULT_AUTOMATIONS,
  DEFAULT_NOTIFICATIONS,
  isGroupRef,
  openBotPanel,
  useBotPanelStore,
} from "./bots-query";
import "@/styles/bot-create.css";
import "@/styles/bot-panel.css";
import { BotFace } from "./winkfold/winkfold-face";
import { isWinkfoldMascot, parseWinkfoldMascot, winkfoldLabel } from "./winkfold/winkfold-mascot";

const WinkfoldPicker = lazy(() => import("./winkfold/winkfold-picker").then((module) => ({ default: module.WinkfoldPicker })));
const avatarLabel = (bot: Bot) => (bot.avatar ? "Foto subida" : isWinkfoldMascot(bot.mascot) ? winkfoldLabel(parseWinkfoldMascot(bot.mascot)) : bot.mascot.startsWith("trazo-") ? "Dibujo" : "Mascota");

// El panel de un bot (como en Orca): vive en el panel lateral, al lado del chat que estés mirando. Inicio (qué tiene
// en curso, sus automatizaciones y un compositor para pedirle algo), Conectores, Chats, Archivos y sus Ajustes.

const TABS: { id: Exclude<BotPanelView, "ajustes" | "aprendizaje" | { file: string }>; label: string; Icon: () => ReactNode }[] = [
  { id: "inicio", label: "Inicio", Icon: HomeIcon },
  { id: "conectores", label: "Conectores", Icon: LinkIcon },
  { id: "chats", label: "Chats", Icon: ChatsIcon },
  { id: "archivos", label: "Archivos", Icon: FolderIcon },
  { id: "prompts", label: "Prompts", Icon: CodeIcon },
];

const AUTOMATION_ICONS: Record<BotAutomation["kind"], () => ReactNode> = { trigger: FlashIcon, look: EyeIcon, memory: MoonIcon, schedule: TimerIcon };
const STALE_OPTIONS = [1, 3, 5, 7, 14, 30];
const FILE_LABELS: Record<string, string> = { "SOUL.md": "Alma", "MEMORY.md": "Memoria" };
const MODEL_LABELS: Record<string, string> = { "claude-opus-5-5": "Opus 5.5", "claude-fable-5-1": "Fable 5.1", "claude-sonnet-5-5": "Sonnet 5.5", "claude-haiku-4-5": "Haiku 4.5" };
const ACCESS_LABELS: Record<string, string> = { ask: "Pide permiso", edits: "Acepta ediciones", sandbox: "Autónomo en sandbox", full: "Acceso total" };

const kbOf = (bytes: number) => (bytes < 1024 ? `${bytes} B` : `${Math.round(bytes / 1024)} KB`);

const Mascot = ({ bot, size }: { bot: Bot; size: number }) => (
  <span className="bot-panel-mascot" style={{ width: size, height: size, background: bot.color ?? BOT_DEFAULT_COLOR } as CSSProperties}>
    <BotFace bot={bot} />
  </span>
);

const Switch = ({ label, isOn, onToggle }: { label: string; isOn: boolean; onToggle: () => void }) => (
  <button type="button" className="bot-panel-switch" role="switch" aria-checked={isOn} aria-label={label} onClick={onToggle}>
    <i />
  </button>
);

// «Cada lunes» se lee igual, pero con la próxima corrida al lado: así se ve que corre sola.
const automationWhen = (automation: BotAutomation) => {
  if (!automation.nextRunAt) return automation.when;
  const next = new Date(automation.nextRunAt);
  const isToday = next.toDateString() === new Date().toDateString();
  const time = next.toLocaleTimeString("es", { hour: "numeric", minute: "2-digit" });
  return `${automation.when} · próxima ${isToday ? `hoy ${time}` : `${next.toLocaleDateString("es", { weekday: "short" })} ${time}`}`;
};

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
  // Al abrir el panel vuelve la última pestaña guardada; si era la del bot y aquí no hay bot, van las opciones.
  const isStaleBotPanel = useSidePanelStore((state) => state.isOpen && state.surface === "bot" && isLoaded && !botId);
  useEffect(() => {
    if (isStaleBotPanel) useSidePanelStore.getState().setSurface("menu");
  }, [isStaleBotPanel]);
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
  const isTab = typeof view === "string" && view !== "ajustes" && view !== "aprendizaje";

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
            {view === "aprendizaje" ? <BotLearning bot={bot} /> : null}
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
    // avatar: null quita la foto subida (al elegir un avatar de Winkfold).
    mutationFn: (changes: Partial<Omit<Bot, "avatar">> & { avatar?: string | null }) => apiRequest<{ bot: Bot }>(`/bots/${bot.id}`, { method: "PATCH", body: changes }),
    onMutate: (changes) => {
      queryClient.setQueryData(botsQuery.queryKey, (data) => (data ? { bots: data.bots.map((entry) => (entry.id === bot.id ? { ...entry, ...changes, avatar: changes.avatar === null ? undefined : (changes.avatar ?? entry.avatar) } : entry)) } : data));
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
              detail={[automationWhen(automation), automation.detail].filter(Boolean).join(" · ")}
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

const EMPTY_LOGOS = ["slack", "google", "linear", "github"];
const ACCOUNT_WAIT_MS = 5 * 60_000;

// Conectores (como en Orca): sin ninguno, los cuatro logos y «Agregar conector»; con alguno, la lista para quitarlos.
// Iniciar sesión en un conector desde aquí (server: mcp-login.mjs): abre la autorización en otra pestaña y pregunta
// cada 2 s hasta que Claude Code guarda la sesión. Con sesión, el mismo botón la cierra.
// Como el «Finish in your browser» de Orca: mientras el login del conector sigue abierto en el navegador.
const LoginWaitDialog = ({ connector, onOpenPage, onClose }: { connector: BotConnector; onOpenPage?: () => void; onClose: () => void }) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    dialogRef.current?.showModal();
  }, []);
  const app = BOT_APPS.find((entry) => entry.id === connector.id);
  const name = app?.name ?? connector.id;
  return (
    <dialog ref={dialogRef} className="bot-login-dialog" onCancel={onClose} onClick={(event) => event.target === dialogRef.current && onClose()} aria-label={`Iniciar sesión en ${name}`}>
      <button type="button" className="bot-login-dialog-x" onClick={onClose} aria-label="Cerrar">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
      </button>
      {app ? <AppLogo logo={app.logo} /> : <span className="bot-app-logo is-md is-blank"><LinkIcon /></span>}
      <strong>Termina en tu navegador</strong>
      <p>
        <svg className="bot-login-spin" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" strokeOpacity="0.25" strokeWidth="1.6" /><path d="M8 2a6 6 0 0 1 6 6" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>
        Inicia sesión en {name} y permite el acceso.
      </p>
      <div className="bot-login-dialog-actions">
        <button type="button" className="bot-login-dialog-close" onClick={onClose}>
          Cerrar
        </button>
        <button type="button" className="bot-login-dialog-open" onClick={onOpenPage} disabled={!onOpenPage}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 4h6v6M20 4l-9 9M18 14v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
          Abrir la página otra vez
        </button>
      </div>
    </dialog>
  );
};

const ConnectorSignIn = ({ bot, connector, onWaiting, autoStart }: { bot: Bot; connector: BotConnector; onWaiting?: (isWaiting: boolean) => void; autoStart?: boolean }) => {
  const queryClient = useQueryClient();
  const [isWaiting, setIsWaiting] = useState(false);
  // La página de login que se abrió, para «Abrir la página otra vez» como en Orca si cerraste la pestaña.
  const [pageUrl, setPageUrl] = useState("");
  useEffect(() => onWaiting?.(isWaiting), [isWaiting]);
  const [isDialogClosed, setIsDialogClosed] = useState(false);
  const [isStarting, setIsStarting] = useState(false);
  const openPage = () => {
    const tab = window.open(pageUrl, "_blank");
    if (tab) tab.opener = null;
  };
  const [error, setError] = useState("");
  const refresh = () => queryClient.invalidateQueries({ queryKey: botConnectorsKey(bot.id) });
  const [isWaitingAccount, setIsWaitingAccount] = useState(false);
  useEffect(() => {
    if (!isWaiting) return;
    const timer = window.setInterval(async () => {
      const login = await apiRequest<{ name: string | null; status: string; error: string | null }>("/mcp-login").catch(() => null);
      if (!login || login.name !== connector.id || login.status === "pending") return;
      setIsWaiting(false);
      if (login.status === "failed") setError(login.error ?? "No se completó el inicio de sesión.");
      void refresh();
    }, 2000);
    return () => window.clearInterval(timer);
  }, [isWaiting]);
  // Como el «Add … to GitHub» de Orca: los logins de conectores viajan con tu cuenta de Lens Sync a tus otras PCs, así
  // que sin cuenta primero abre el login de Lens Sync en el navegador (su página /login, que vuelve a esta PC) y
  // espera a que la cuenta quede puesta.
  const askForAccount = async () => {
    const sync = await queryClient.fetchQuery(syncStatusQuery).catch(() => null);
    if (sync?.configured) return true;
    const label = BOT_APPS.find((app) => app.id === connector.id)?.name ?? connector.id;
    // Sin cuenta, la pestaña de espera sobra: primero va el login de Lens Sync.
    dropLoginTab();
    const isConfirmed = await confirmAction({
      title: `Conectar ${bot.name} a ${label}`,
      detail: `${label} se guarda en tu cuenta de Lens Sync para usarlo en todas tus PCs. Inicia sesión para seguir.`,
      confirmLabel: "Iniciar sesión",
    });
    if (!isConfirmed) return false;
    const { url } = await apiRequest<{ url: string }>("/sync/web-login", { method: "POST", body: {} });
    window.open(url, "_blank", "noopener");
    setIsWaitingAccount(true);
    for (const deadline = Date.now() + ACCOUNT_WAIT_MS; Date.now() < deadline; ) {
      await new Promise((resolveWait) => window.setTimeout(resolveWait, 2000));
      const next = await apiRequest<SyncStatus>("/sync").catch(() => null);
      if (!next?.configured) continue;
      queryClient.setQueryData(syncStatusQuery.queryKey, next);
      setIsWaitingAccount(false);
      // El navegador no deja abrir otra pestaña tanto rato después del clic: el login del conector va con el próximo.
      setError(`Cuenta lista. Toca «Iniciar sesión» para conectar ${label}.`);
      return false;
    }
    setIsWaitingAccount(false);
    setError("No terminaste de iniciar sesión. Vuelve a intentarlo.");
    return false;
  };
  // Con un clic propio abre ya la pestaña de espera; si viene de «Agregar», esa pestaña ya la abrió el catálogo.
  const signIn = async (isClick = true) => {
    if (isClick) openLoginTab();
    setError("");
    setIsDialogClosed(false);
    setIsStarting(true);
    try {
      await startSignIn();
    } finally {
      setIsStarting(false);
      dropLoginTab();
    }
  };
  const startSignIn = async () => {
    if (!(await askForAccount())) return;
    try {
      const { url } = await apiRequest<{ url: string }>(`/bots/${bot.id}/conectores/${connector.id}/login`, { method: "POST" });
      setPageUrl(url);
      setIsDialogClosed(false);
      const waiting = takeLoginTab();
      if (waiting) waiting.location.href = url;
      const tab = waiting ?? window.open(url, "_blank");
      if (tab) tab.opener = null;
      else setError("El navegador bloqueó la ventana. Permite ventanas emergentes y vuelve a tocar «Iniciar sesión».");
      setIsWaiting(true);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : String(caught));
    }
  };
  useEffect(() => {
    if (autoStart) void signIn(false).catch((caught: Error) => setError(caught.message));
  }, []);
  const signOut = useMutation({
    mutationFn: () => apiRequest<BotConnectorsResponse>(`/bots/${bot.id}/conectores/${connector.id}/logout`, { method: "POST" }),
    onSuccess: (result) => queryClient.setQueryData(botConnectorsKey(bot.id), result),
  });
  if (connector.auth === "ok")
    return (
      <button type="button" className="bot-connector-auth is-on" onClick={() => signOut.mutate()} disabled={signOut.isPending} title="Cerrar la sesión de este conector">
        <TickIcon />
        <span>Conectado</span>
        <em>Cerrar sesión</em>
      </button>
    );
  return (
    <span className="bot-connector-auth-wrap">
      {isWaiting && pageUrl ? (
        <button type="button" className="bot-connector-auth" onClick={openPage}>
          Abrir la página otra vez
        </button>
      ) : (
        <button type="button" className="bot-connector-auth" onClick={() => void signIn().catch((caught: Error) => setError(caught.message))} disabled={isWaiting || isWaitingAccount}>
          {isWaitingAccount ? "Esperando tu cuenta…" : isWaiting ? "Esperando…" : "Iniciar sesión"}
        </button>
      )}
      {error ? <em className="bot-connector-auth-error" title={error}>{error}</em> : null}
      {(isStarting || (isWaiting && pageUrl)) && !isDialogClosed ? <LoginWaitDialog connector={connector} onOpenPage={pageUrl ? openPage : undefined} onClose={() => setIsDialogClosed(true)} /> : null}
    </span>
  );
};

const BotConnectors = ({ bot }: { bot: Bot }) => {
  const queryClient = useQueryClient();
  const [isAdding, setIsAdding] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isWaitingLogin, setIsWaitingLogin] = useState(false);
  // La app recién agregada desde el catálogo que pide sesión: su detalle arranca el login solo.
  const [autoSignInId, setAutoSignInId] = useState<string | null>(null);
  const connectors = useQuery({ queryKey: botConnectorsKey(bot.id), queryFn: () => apiRequest<BotConnectorsResponse>(`/bots/${bot.id}/conectores`) });
  const remove = useMutation({
    mutationFn: (id: string) => apiRequest<BotConnectorsResponse>(`/bots/${bot.id}/conectores/${id}`, { method: "DELETE" }),
    onSuccess: (result) => queryClient.setQueryData(botConnectorsKey(bot.id), result),
  });
  const list = connectors.data?.connectors ?? [];
  const dialog = isAdding ? <BotAppsDialog
        bot={bot}
        data={connectors.data}
        onClose={() => setIsAdding(false)}
        onAdded={(connector) => {
          const app = BOT_APPS.find((entry) => entry.id === connector.id);
          if (!connector.auth || connector.auth === "ok" || app?.signIn === "none") return;
          setIsAdding(false);
          setOpenId(connector.id);
          setAutoSignInId(connector.id);
        }}
      /> : null;
  if (connectors.isLoading) return <div className="bot-panel-scroll" />;
  if (!list.length)
    return (
      <div className="bot-panel-scroll bot-connectors-empty">
        <div className="bot-connectors-logos">
          {EMPTY_LOGOS.map((logo) => (
            <AppLogo key={logo} logo={logo} />
          ))}
        </div>
        <p>
          Deja que la gente llegue a {bot.name} desde Slack, GitHub y Linear, y que trabaje en tu Google y otras apps.
        </p>
        <button type="button" className="bot-connectors-add" onClick={() => setIsAdding(true)}>
          <AddIcon />
          Agregar conector
        </button>
        {connectors.data?.github ? <em className="bot-connectors-gh">GitHub ya funciona con tu cuenta @{connectors.data.github}.</em> : null}
        {dialog}
      </div>
    );
  const open = list.find((connector) => connector.id === openId);
  if (open) {
    const app = BOT_APPS.find((entry) => entry.id === open.id);
    const name = app?.name ?? (open.id === "composio" ? "Composio" : open.id);
    const canSignIn = Boolean(open.auth) && open.id !== "composio" && app?.signIn !== "none";
    const signedIn = open.auth === "ok";
    const rows: [string, ReactNode][] = [
      ["Usa", app?.line ?? (open.id === "composio" ? "Las apps que conectaste en Composio" : "Herramientas de este conector")],
      [open.command ? "Comando" : "Dirección", <code key="a">{open.command ?? (open.url || "Sin dirección")}</code>],
      ["Quién", `Cualquiera que le pida algo a ${bot.name} puede usarlo`],
    ];
    // Como en Orca: si la app no pide sesión, no lleva la fila.
    if (canSignIn) rows.push(["Sesión", signedIn ? "La guarda Claude Code" : "Claude Code no tiene la sesión iniciada"]);
    return (
      <div className="bot-panel-scroll">
        <button type="button" className="bot-connector-back" onClick={() => { setOpenId(null); setIsMenuOpen(false); setIsWaitingLogin(false); }}>
          <ChevronIcon />
          Conectores
        </button>
        <div className="bot-connector-detail-head">
          {app || open.id === "composio" ? <AppLogo logo={app?.logo ?? "composio"} /> : <span className="bot-app-logo is-md is-blank"><LinkIcon /></span>}
          <span className="bot-panel-row-text">
            <strong>{name}</strong>
            {canSignIn && !signedIn && isWaitingLogin ? <em>Termina en el navegador</em> : canSignIn && !signedIn ? <em className="bot-connector-warn">Falta iniciar sesión</em> : <em>{signedIn ? "Sesión iniciada" : "Conectado"}</em>}
          </span>
          {canSignIn && !signedIn ? <ConnectorSignIn bot={bot} connector={open} onWaiting={setIsWaitingLogin} autoStart={autoSignInId === open.id} /> : null}
          <div className="bot-connector-menu-wrap">
            <button type="button" className="bot-connector-dots" aria-label={`Opciones de ${name}`} aria-expanded={isMenuOpen} onClick={() => setIsMenuOpen(!isMenuOpen)}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="12" r="1.8" /><circle cx="12" cy="12" r="1.8" /><circle cx="19" cy="12" r="1.8" /></svg>
            </button>
            {isMenuOpen ? (
              <div className="bot-connector-menu" role="menu">
                {canSignIn && signedIn ? <ConnectorSignIn bot={bot} connector={open} /> : null}
                <button type="button" className="bot-connector-remove" onClick={() => remove.mutate(open.id, { onSuccess: () => { setOpenId(null); setIsMenuOpen(false); } })} disabled={remove.isPending}>
                  <TrashIcon />
                  Quitar
                </button>
              </div>
            ) : null}
          </div>
        </div>
        <dl className="bot-connector-facts">
          {rows.map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
        {dialog}
      </div>
    );
  }
  return (
    <div className="bot-panel-scroll">
      <div className="bot-connectors-head">
        <p>Conectores</p>
        <button type="button" className="bot-connectors-head-add" onClick={() => setIsAdding(true)}>
          <AddIcon />
          Agregar
        </button>
      </div>
      <div className="bot-connector-list">
        {connectors.data?.github ? (
          <div className="bot-connector-card">
            <div className="bot-connector-row">
              <AppLogo logo="github" size="sm" />
              <span className="bot-panel-row-text">
                <strong>GitHub</strong>
                <em>Como @{connectors.data.github}, con gh</em>
              </span>
            </div>
          </div>
        ) : null}
        {list.map((connector) => {
          const app = BOT_APPS.find((entry) => entry.id === connector.id);
          const name = app?.name ?? (connector.id === "composio" ? "Composio" : connector.id);
          const canSignIn = Boolean(connector.auth) && connector.id !== "composio" && app?.signIn !== "none";
          return (
            <div key={connector.id} className="bot-connector-card">
              <div className="bot-connector-row">
                <button type="button" className="bot-connector-open" onClick={() => setOpenId(connector.id)}>
                  {app || connector.id === "composio" ? <AppLogo logo={app?.logo ?? "composio"} size="sm" /> : <span className="bot-app-logo is-sm is-blank"><LinkIcon /></span>}
                  <span className="bot-panel-row-text">
                    <strong>{name}</strong>
                    {canSignIn && connector.auth !== "ok" ? (
                      <em className="bot-connector-warn">Falta iniciar sesión</em>
                    ) : (
                      <em title={connector.command}>{connector.auth === "ok" ? "Sesión iniciada" : connectorLine(connector, app)}</em>
                    )}
                  </span>
                </button>
                <button type="button" className="bot-connector-more" aria-label={`Ver ${name}`} onClick={() => setOpenId(connector.id)}>
                  <ChevronIcon />
                </button>
              </div>
            </div>
          );
        })}
      </div>
      {dialog}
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

interface LearningEntry {
  at: number;
  sessionId: string | null;
  title: string;
  added: string[];
  forgotten: string[];
  files: string[];
  isFromMemory?: boolean;
}

const DATED_FACT = /^\s*[-*]\s+(\d{4}-\d{2}-\d{2})(?:\s*[:–—-]\s*|\s+)(.+)$/;
const dayLabel = (at: number) => new Date(at).toLocaleDateString("es", { weekday: "long", day: "numeric", month: "long" });

// Historial de aprendizaje: lo que el bot sumó u olvidó de su memoria en cada chat, del más nuevo al más viejo. Las
// líneas fechadas de MEMORY.md de antes de que existiera el historial salen como «Ya lo sabía».
const BotLearning = ({ bot }: { bot: Bot }) => {
  const setView = useBotPanelStore((state) => state.setView);
  const openChat = useOpenBotChat(bot);
  const log = useQuery({ queryKey: ["bots", bot.id, "aprendizaje"], queryFn: () => apiRequest<{ entries: LearningEntry[] }>(`/bots/${bot.id}/aprendizaje`) });
  const memory = useQuery({ queryKey: ["bots", bot.id, "archivo", "MEMORY.md"], queryFn: () => apiRequest<{ text: string }>(`/bots/${bot.id}/archivos/MEMORY.md`) });
  const logged = log.data?.entries ?? [];
  const firstLogged = logged.at(-1)?.at ?? Infinity;
  const fromMemory = new Map<string, string[]>();
  for (const line of (memory.data?.text ?? "").split(/\r?\n/)) {
    const match = DATED_FACT.exec(line);
    if (match && new Date(`${match[1]}T12:00`).getTime() < firstLogged) fromMemory.set(match[1]!, [...(fromMemory.get(match[1]!) ?? []), match[2]!]);
  }
  const entries: LearningEntry[] = [
    ...logged,
    ...[...fromMemory].sort(([a], [b]) => b.localeCompare(a)).map(([day, added]) => ({ at: new Date(`${day}T12:00`).getTime(), sessionId: null, title: "Ya estaba en su memoria", added, forgotten: [], files: [], isFromMemory: true })),
  ];
  const days = entries.reduce<{ day: string; entries: LearningEntry[] }[]>((list, entry) => {
    const day = dayLabel(entry.at);
    if (list.at(-1)?.day === day) list.at(-1)!.entries.push(entry);
    else list.push({ day, entries: [entry] });
    return list;
  }, []);
  return (
    <div className="bot-panel-file">
      <header className="bot-panel-crumbs">
        <button type="button" onClick={() => setView("ajustes")} aria-label="Volver a Ajustes">
          <ChevronIcon />
        </button>
        <span>{bot.name} /</span>
        <strong>Historial de aprendizaje</strong>
      </header>
      <div className="bot-panel-scroll bot-learning">
        {!entries.length ? (
          <p className="bot-panel-card-empty">{log.isLoading || memory.isLoading ? "Cargando…" : `${bot.name} todavía no guardó nada en su memoria. Cuando sume u olvide algo en un chat, sale acá.`}</p>
        ) : (
          days.map(({ day, entries: dayEntries }) => (
            <section key={day} className="bot-learning-day">
              <p className="bot-panel-label">{day}</p>
              {dayEntries.map((entry) => (
                <article key={`${entry.at}-${entry.title}`} className="bot-learning-entry">
                  <header>
                    {entry.sessionId ? (
                      <button type="button" onClick={() => void openChat(entry.sessionId!)} title="Abrir ese chat">
                        {entry.title || "Chat sin título"}
                      </button>
                    ) : (
                      <span>{entry.title}</span>
                    )}
                    {entry.isFromMemory ? null : <time>{new Date(entry.at).toLocaleTimeString("es", { hour: "2-digit", minute: "2-digit" })}</time>}
                  </header>
                  {entry.added.length ? (
                    <ul>
                      {entry.added.map((line) => (
                        <li key={line} className="is-added">{line.replace(/^\s*[-*]\s+/, "")}</li>
                      ))}
                    </ul>
                  ) : null}
                  {entry.forgotten.length ? (
                    <ul>
                      {entry.forgotten.map((line) => (
                        <li key={line} className="is-forgotten">{line.replace(/^\s*[-*]\s+/, "")}</li>
                      ))}
                    </ul>
                  ) : null}
                  {entry.files.length ? (
                    <p className="bot-learning-files">
                      {entry.files.map((file) => (
                        <span key={file}>{file}</span>
                      ))}
                    </p>
                  ) : null}
                </article>
              ))}
            </section>
          ))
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

// Leer y editar SOUL.md o MEMORY.md: lo que el bot es y lo que aprendió.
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
  group: "Siempre" | "Automatizaciones" | "Habilidades" | "Aprendido";
  title: string;
  detail: string;
  file: string;
  text: string;
  isFromTemplate?: boolean;
  isUserSkill?: boolean;
}

interface UserSkill {
  name: string;
  folder: string;
  description: string;
}

// Tus skills de Claude Code (~/.claude/skills) para dárselas al bot: las que ya tiene salen marcadas y se quitan igual.
const SkillPicker = ({ bot, onToggle }: { bot: Bot; onToggle: (folder: string) => void }) => {
  const skills = useQuery({ queryKey: ["agents", "skills"], queryFn: () => apiRequest<UserSkill[]>("/agents/skills") });
  const given = new Set(bot.skills ?? []);
  if (skills.isLoading) return <p className="bot-panel-card-empty">Cargando tus skills…</p>;
  if (!skills.data?.length) return <p className="bot-panel-card-empty">No tienes skills en ~/.claude/skills.</p>;
  return (
    <div className="bot-panel-card bot-skill-picker">
      {skills.data.map((skill) => {
        const isGiven = given.has(skill.folder);
        return (
          <Row
            key={skill.folder}
            Icon={isGiven ? TickIcon : DocumentIcon}
            title={skill.name}
            detail={skill.description}
            end={<span className={`bot-skill-pick${isGiven ? " is-given" : ""}`}>{isGiven ? "Quitar" : "Añadir"}</span>}
            onClick={() => onToggle(skill.folder)}
          />
        );
      })}
    </div>
  );
};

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
  const [isPicking, setPicking] = useState(false);
  const patch = usePatchBot(bot);
  const toggleSkill = (folder: string) => {
    const current = bot.skills ?? [];
    const skills = current.includes(folder) ? current.filter((name) => name !== folder) : [...current, folder];
    patch.mutate({ skills }, { onSettled: () => void queryClient.invalidateQueries({ queryKey: ["bots", bot.id, "prompts"] }) });
  };
  const runNow = useMutation({
    mutationFn: (automationId: string) => apiRequest<{ workspaceId: string; sessionId: string | null }>(`/bots/${bot.id}/automatizaciones/${automationId}/correr`, { method: "POST" }),
    onSuccess: ({ workspaceId, sessionId }) => {
      void queryClient.invalidateQueries({ queryKey: botsQuery.queryKey });
      void (sessionId ? navigate({ to: "/w/$workspaceId/s/$sessionId", params: { workspaceId, sessionId } }) : navigate({ to: "/w/$workspaceId", params: { workspaceId } }));
    },
  });
  const groups = (["Siempre", "Automatizaciones", "Habilidades", "Aprendido"] as const).map((group) => ({ group, items: prompts.data?.prompts.filter((prompt) => prompt.group === group) ?? [] }));
  return (
    <div className="bot-panel-scroll bot-panel-prompts">
      <p className="bot-panel-hint">Vienen de Orca. Workspaces los guarda en la carpeta del bot y los actualiza al abrirlo; lo tuyo va en Alma y Memoria.</p>
      {prompts.isLoading ? <p className="bot-panel-card-empty">Cargando…</p> : null}
      {prompts.error ? <p className="bot-panel-error">{prompts.error.message}</p> : null}
      {groups.map(({ group, items }) =>
        items.length ? (
          <div key={group}>
            <p className="bot-panel-label">
              {group}
              <span>{items.length}</span>
              {group === "Habilidades" ? (
                <button type="button" className="bot-panel-icon-btn is-small" onClick={() => setPicking(!isPicking)} aria-label="Añadir tus skills" data-tip="Añadir tus skills" aria-expanded={isPicking}>
                  <AddIcon />
                </button>
              ) : null}
            </p>
            {group === "Habilidades" && isPicking ? <SkillPicker bot={bot} onToggle={toggleSkill} /> : null}
            {group === "Habilidades" && patch.error ? <p className="bot-panel-error">{patch.error.message}</p> : null}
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
                          {prompt.isUserSkill ? <span className="bot-panel-badge">Tuya</span> : null}
                        </strong>
                        <em>{prompt.detail}</em>
                      </span>
                      <ChevronIcon />
                    </button>
                    {isOpen ? (
                      <div className="bot-panel-prompt-body">
                        <div className="bot-panel-prompt-meta">
                          {prompt.file ? <code>{prompt.file}</code> : <code>Lo guarda Hanami</code>}
                          {prompt.isUserSkill ? (
                            <button type="button" className="bot-panel-share" disabled={patch.isPending} onClick={() => toggleSkill(prompt.title)}>
                              Quitar
                            </button>
                          ) : null}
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
  const [isPickerOpen, setPickerOpen] = useState(false);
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

        <p className="bot-panel-label">Apariencia</p>
        <div className="bot-panel-card">
          <Row Icon={SmileIcon} title="Avatar" detail={avatarLabel(bot)} onClick={() => setPickerOpen(true)} />
        </div>
        {isPickerOpen ? (
          <Suspense fallback={null}>
            <WinkfoldPicker
              mascot={bot.mascot}
              botName={bot.name}
              botColor={bot.color ?? BOT_DEFAULT_COLOR}
              onClose={() => setPickerOpen(false)}
              onPick={(mascot) => {
                patch.mutate({ mascot, ...(bot.avatar ? { avatar: null } : {}) });
                setPickerOpen(false);
              }}
            />
          </Suspense>
        ) : null}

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
          <Row Icon={SmileIcon} title="Alma" detail="SOUL.md" onClick={() => setView({ file: "SOUL.md" })} />
          <Row Icon={BookIcon} title="Memoria" detail="MEMORY.md" onClick={() => setView({ file: "MEMORY.md" })} />
          <Row Icon={TimerIcon} title="Historial de aprendizaje" detail="Qué sumó y qué olvidó en cada chat" onClick={() => setView("aprendizaje")} />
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
