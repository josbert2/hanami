import { useMutation, useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { type CSSProperties, type ReactNode, useEffect, useRef, useState } from "react";
import { useShallow } from "zustand/react/shallow";
import { apiRequest } from "@/api/client";
import { sessionsQuery, workspacesQuery } from "@/api/queries";
import { confirmAction } from "@/components/dialogs/confirm-dialog";
import { EspacioLink } from "@/components/sidebar/espacio-link";
import { ArtefactosLink } from "@/components/sidebar/artefactos-link";
import { KbLink } from "@/components/sidebar/kb-link";
import { TeamsSidebar } from "./teams/teams-sidebar";
import { ProyectosLink } from "@/components/sidebar/proyectos-link";
import { useSaveWorkspaceField } from "@/components/sidebar/use-save-workspace-field";
import { useSidebarPrefsStore } from "@/stores/sidebar-prefs-store";
import { useAppearanceStore } from "@/components/settings/appearance/appearance-store";
import type { Run, Session } from "@/api/types";
import { useCurrentSessionId, useCurrentWorkspaceId } from "@/hooks/use-current-workspace";
import { LAST_SESSIONS_KEY, useSessionTabsStore } from "@/components/thread/session-tabs-store";
import { useRunsStore } from "@/live/runs-store";
import { relativeTime } from "@/utils/relative-time";
import { type BotMenuAnchor, BotContextMenu } from "./bot-context-menu";
import { BotCreateDialog } from "./bot-create-dialog";
import { BotGroupDialog, GroupFaces } from "./bot-group-dialog";
import { AddIcon as PlusIcon, ArchiveIcon, BotIcon, CategoryIcon, ChatIcon, ChevronIcon, DocumentIcon, GroupIcon, HomeChatIcon, ListViewIcon, MoonIcon, PauseIcon, SettingsLinesIcon, TrashIcon } from "./bot-icons";
import { type Bot, BOT_DEFAULT_COLOR, type BotGroup, botGroupsQuery, botImage, botsQuery, openBotPanel, useBotCreateRequest } from "./bots-query";
import { type BotsSort, useBotsViewStore } from "./bots-view-store";
import { useDragOrder } from "./use-drag-order";
import type { BotDraft } from "./bot-templates";
import { BotTemplatesDialog } from "./bot-templates-dialog";

// Barra lateral, variante 3 del mockup manual-20261120-barra: los bots como una fila de mascotas arriba, con un anillo
// de estado (ámbar te necesita, lima trabajando), y debajo la lista de workspaces. Son dos cosas separadas.
// Mascotas: Orca (stablyai/orca), licencia MIT, en /mascotas.


const AddIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M18 12.75H6C5.59 12.75 5.25 12.41 5.25 12C5.25 11.59 5.59 11.25 6 11.25H18C18.41 11.25 18.75 11.59 18.75 12C18.75 12.41 18.41 12.75 18 12.75Z" />
    <path d="M12 18.75C11.59 18.75 11.25 18.41 11.25 18V6C11.25 5.59 11.59 5.25 12 5.25C12.41 5.25 12.75 5.59 12.75 6V18C12.75 18.41 12.41 18.75 12 18.75Z" />
  </svg>
);

const SORTS: { id: BotsSort; label: string }[] = [
  { id: "manual", label: "Manual" },
  { id: "actividad", label: "Actividad del agente" },
  { id: "reciente", label: "Reciente" },
  { id: "nombre", label: "Nombre" },
];
const DAY_MS = 86_400_000;
const LIST_CHATS = 3;
// As many as fit between «Bots» and its two buttons in the 272px sidebar; the rest go in «+N».
const COMPACT_FACES = 4;

// «Opciones de bots» (como el de Orca): vista, orden y filtros. Va fijo a la pantalla para que la barra no lo recorte.
const BotsOptionsMenu = () => {
  const prefs = useBotsViewStore(useShallow((state) => ({ view: state.view, sort: state.sort, hidePaused: state.hidePaused, hideSleeping: state.hideSleeping, set: state.set })));
  const [anchor, setAnchor] = useState<DOMRect | null>(null);
  const [isSortOpen, setSortOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const close = () => {
    setAnchor(null);
    setSortOpen(false);
  };
  useEffect(() => {
    if (!anchor) return;
    const closeOnOutside = (event: PointerEvent) => {
      if (!(event.target instanceof Node && rootRef.current?.contains(event.target))) close();
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
    };
    document.addEventListener("pointerdown", closeOnOutside);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutside);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [anchor]);
  const Toggle = ({ Icon, label, isOn, onToggle }: { Icon: () => ReactNode; label: string; isOn: boolean; onToggle: () => void }) => (
    <button type="button" role="menuitemcheckbox" aria-checked={isOn} className="bots-menu-item" onClick={onToggle}>
      <Icon />
      <span>{label}</span>
      <span className="bots-menu-switch" aria-hidden="true" />
    </button>
  );
  return (
    <div className="bots-menu-root" ref={rootRef}>
      <button ref={buttonRef} type="button" className="bots-strip-options" aria-label="Opciones de bots" aria-haspopup="menu" aria-expanded={Boolean(anchor)} data-tip="Opciones de bots" onClick={() => (anchor ? close() : setAnchor(buttonRef.current?.getBoundingClientRect() ?? null))}>
        <SettingsLinesIcon />
      </button>
      {anchor ? (
        <div className="bots-menu" role="menu" aria-label="Opciones de bots" style={{ top: anchor.top, left: anchor.right + 8 } as CSSProperties}>
          <p className="bots-menu-label">Opciones de bots</p>
          <div className="bots-menu-sub">
            <button type="button" role="menuitem" aria-haspopup="menu" aria-expanded={isSortOpen} className="bots-menu-item" onClick={() => setSortOpen(!isSortOpen)} onPointerEnter={() => setSortOpen(true)}>
              <span>Ordenar por</span>
              <em>{SORTS.find((entry) => entry.id === prefs.sort)?.label}</em>
              <ChevronIcon />
            </button>
            {isSortOpen ? (
              <div className="bots-menu is-sub" role="menu" aria-label="Ordenar por">
                {SORTS.map((entry) => (
                  <button key={entry.id} type="button" role="menuitemradio" aria-checked={prefs.sort === entry.id} className="bots-menu-item is-radio" onClick={() => { prefs.set({ sort: entry.id }); close(); }}>
                    <span className="bots-menu-dot" aria-hidden="true" />
                    <span>{entry.label}</span>
                  </button>
                ))}
              </div>
            ) : null}
          </div>
          <hr />
          <p className="bots-menu-label">Vista</p>
          <div onPointerEnter={() => setSortOpen(false)}>
            <button type="button" role="menuitemradio" aria-checked={prefs.view === "mascotas"} className="bots-menu-item" onClick={() => prefs.set({ view: "mascotas" })}>
              <CategoryIcon />
              <span>Mascotas</span>
              {prefs.view === "mascotas" ? <span className="bots-menu-dot is-on" aria-hidden="true" /> : null}
            </button>
            <button type="button" role="menuitemradio" aria-checked={prefs.view === "lista"} className="bots-menu-item" onClick={() => prefs.set({ view: "lista" })}>
              <ListViewIcon />
              <span>Lista con chats</span>
              {prefs.view === "lista" ? <span className="bots-menu-dot is-on" aria-hidden="true" /> : null}
            </button>
            <button type="button" role="menuitemradio" aria-checked={prefs.view === "compacta"} className="bots-menu-item" onClick={() => prefs.set({ view: "compacta" })}>
              <GroupIcon />
              <span>Compacta</span>
              {prefs.view === "compacta" ? <span className="bots-menu-dot is-on" aria-hidden="true" /> : null}
            </button>
            <hr />
            <p className="bots-menu-label">Filtros</p>
            <Toggle Icon={PauseIcon} label="Ocultar bots pausados" isOn={prefs.hidePaused} onToggle={() => prefs.set({ hidePaused: !prefs.hidePaused })} />
            <Toggle Icon={MoonIcon} label="Ocultar chats dormidos" isOn={prefs.hideSleeping} onToggle={() => prefs.set({ hideSleeping: !prefs.hideSleeping })} />
          </div>
        </div>
      ) : null}
    </div>
  );
};

// El «+» de Bots (como en Orca): un bot nuevo (en blanco o desde una plantilla) o un grupo.
const BotsAddMenu = ({ onBlank, onTemplates, onGroup }: { onBlank: () => void; onTemplates: () => void; onGroup: () => void }) => {
  const [anchor, setAnchor] = useState<DOMRect | null>(null);
  const [isBotOpen, setBotOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const close = () => {
    setAnchor(null);
    setBotOpen(false);
  };
  useEffect(() => {
    if (!anchor) return;
    const closeOnOutside = (event: PointerEvent) => {
      if (!(event.target instanceof Node && rootRef.current?.contains(event.target))) close();
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
    };
    document.addEventListener("pointerdown", closeOnOutside);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutside);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [anchor]);
  const pick = (action: () => void) => {
    close();
    action();
  };
  return (
    <div className="bots-menu-root" ref={rootRef}>
      <button ref={buttonRef} type="button" className="bots-strip-options" aria-label="Nuevo bot o grupo" aria-haspopup="menu" aria-expanded={Boolean(anchor)} data-tip="Nuevo bot o grupo" onClick={() => (anchor ? close() : setAnchor(buttonRef.current?.getBoundingClientRect() ?? null))}>
        <PlusIcon />
      </button>
      {anchor ? (
        <div className="bots-menu is-add" role="menu" aria-label="Nuevo" style={{ top: anchor.bottom + 6, left: anchor.left } as CSSProperties}>
          <div className="bots-menu-sub">
            <button type="button" role="menuitem" aria-haspopup="menu" aria-expanded={isBotOpen} className="bots-menu-item" onClick={() => setBotOpen(!isBotOpen)} onPointerEnter={() => setBotOpen(true)}>
              <BotIcon />
              <span>Nuevo bot</span>
              <ChevronIcon />
            </button>
            {isBotOpen ? (
              <div className="bots-menu is-sub" role="menu" aria-label="Nuevo bot">
                <button type="button" role="menuitem" className="bots-menu-item" onClick={() => pick(onBlank)}>
                  <PlusIcon />
                  <span>En blanco</span>
                </button>
                <button type="button" role="menuitem" className="bots-menu-item" onClick={() => pick(onTemplates)}>
                  <DocumentIcon />
                  <span>Desde una plantilla</span>
                </button>
              </div>
            ) : null}
          </div>
          <button type="button" role="menuitem" className="bots-menu-item" onPointerEnter={() => setBotOpen(false)} onClick={() => pick(onGroup)}>
            <GroupIcon />
            <span>Nuevo grupo</span>
          </button>
        </div>
      ) : null}
    </div>
  );
};

// Lo que el bot hace ahora, de sus corridas en vivo: te necesita gana a trabajando.
const liveOf = (runs: Run[], bot: Bot) => {
  const own = runs.filter((run) => bot.workspaceId && run.workspaceId === bot.workspaceId);
  return own.find((run) => run.state === "approval") ?? own.find((run) => run.state === "working") ?? null;
};

const readLastSessions = (): Record<string, string> => {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(LAST_SESSIONS_KEY) ?? "{}");
    return saved && typeof saved === "object" ? (saved as Record<string, string>) : {};
  } catch {
    return {};
  }
};

export const BotsStrip = () => {
  const bots = useQuery(botsQuery);
  const prefs = useBotsViewStore(useShallow((state) => ({ view: state.view, sort: state.sort, hidePaused: state.hidePaused, hideSleeping: state.hideSleeping, isCompactOpen: state.isCompactOpen, set: state.set })));
  const runs = useRunsStore(useShallow((state) => Object.values(state.runs).filter((run) => run.state === "working" || run.state === "approval")));
  const currentSessionId = useCurrentSessionId();
  const currentWorkspaceId = useCurrentWorkspaceId();
  const all = bots.data?.bots ?? [];
  const needsSessions = prefs.view === "lista" || prefs.sort === "reciente";
  const sessionLists = useQueries({ queries: all.map((bot) => ({ ...sessionsQuery(bot.workspaceId ?? ""), enabled: needsSessions && Boolean(bot.workspaceId) })) });
  const workspaces = useQuery(workspacesQuery).data;
  const { mutate: saveField } = useSaveWorkspaceField();
  const archivedOf = (bot: Bot) => new Set(workspaces?.find((workspace) => workspace.id === bot.workspaceId)?.archivedSessions ?? []);
  const sessionsOf = (bot: Bot): Session[] => {
    const archived = archivedOf(bot);
    return [...(sessionLists[all.indexOf(bot)]?.data ?? [])].filter((session) => !archived.has(session.sessionId)).sort((a, b) => b.lastModified - a.lastModified);
  };
  // Archivar un chat (se recupera en Ajustes → Archivo); si es el abierto, vuelve al inicio del bot.
  const archiveChat = (bot: Bot, session: Session) => {
    if (!bot.workspaceId) return;
    saveField({ workspaceId: bot.workspaceId, changes: { archivedSessions: [...archivedOf(bot), session.sessionId] } });
    if (session.sessionId === currentSessionId) open.mutate(bot.id);
  };
  // Borrar un chat del todo, después de confirmar: se va su historial y no se puede retomar. Sale de la lista al toque
  // y vuelve si el servidor no pudo.
  const queryClient = useQueryClient();
  const deleteChat = async (bot: Bot, session: Session) => {
    const workspaceId = bot.workspaceId;
    if (!workspaceId) return;
    const isConfirmed = await confirmAction({
      title: "¿Borrar este chat?",
      detail: `«${session.title || "Chat sin título"}» se borra con todo su historial y ya no se puede retomar. Si solo quieres sacarlo de la lista, archívalo.`,
      confirmLabel: "Borrar chat",
    });
    if (!isConfirmed) return;
    const key = sessionsQuery(workspaceId).queryKey;
    const previous = queryClient.getQueryData(key);
    queryClient.setQueryData(key, (sessions) => sessions?.filter((entry) => entry.sessionId !== session.sessionId));
    if (session.sessionId === currentSessionId) open.mutate(bot.id);
    apiRequest(`/workspaces/${workspaceId}/sessions/${session.sessionId}`, { method: "DELETE" })
      .then(() => queryClient.invalidateQueries({ queryKey: workspacesQuery.queryKey }))
      .catch((error: Error) => {
        queryClient.setQueryData(key, previous);
        window.alert(error.message);
      });
  };
  const lastActive = (bot: Bot) => sessionsOf(bot)[0]?.lastModified ?? (Date.parse(bot.createdAt ?? "") || 0);
  const activityRank = (bot: Bot) => ({ approval: 0, working: 1 })[liveOf(runs, bot)?.state as "approval" | "working"] ?? (bot.active === false ? 3 : 2);
  const visible = all.filter((bot) => !(prefs.hidePaused && bot.active === false));
  // Arrastrar un bot lo deja en ese lugar y pasa el orden a «Manual» (se guarda en bots.json, el orden de siempre).
  const reorder = (ids: string[]) => {
    queryClient.setQueryData(botsQuery.queryKey, (data) => (data ? { ...data, bots: [...ids.flatMap((id) => data.bots.filter((bot) => bot.id === id)), ...data.bots.filter((bot) => !ids.includes(bot.id))] } : data));
    if (prefs.sort !== "manual") prefs.set({ sort: "manual" });
    apiRequest("/bots/orden", { method: "PUT", body: { ids } }).catch(() => void queryClient.invalidateQueries({ queryKey: botsQuery.queryKey }));
  };
  const list = prefs.sort === "nombre" ? visible.toSorted((a, b) => a.name.localeCompare(b.name, "es")) : prefs.sort === "reciente" ? visible.toSorted((a, b) => lastActive(b) - lastActive(a)) : prefs.sort === "actividad" ? visible.toSorted((a, b) => activityRank(a) - activityRank(b)) : visible;
  const listIds = list.map((bot) => bot.id);
  const stripDrag = useDragOrder(listIds, reorder);
  const listDrag = useDragOrder(listIds, reorder, { handle: ".bots-list-head" });
  // Un solo modal a la vez: «Nuevo bot» o la galería de plantillas, que vuelve a «Nuevo bot» con lo elegido.
  const [modal, setModal] = useState<{ kind: "create"; draft: BotDraft | null } | { kind: "templates" } | { kind: "group" } | null>(null);
  const groups = useQuery(botGroupsQuery).data?.groups ?? [];
  const requestedDraft = useBotCreateRequest((state) => state.draft);
  useEffect(() => {
    if (!requestedDraft) return;
    setModal({ kind: "create", draft: requestedDraft });
    useBotCreateRequest.setState({ draft: null });
  }, [requestedDraft]);
  const [menu, setMenu] = useState<BotMenuAnchor | null>(null);
  const openMenu = (bot: Bot) => (event: { preventDefault: () => void; clientX: number; clientY: number }) => {
    event.preventDefault();
    setMenu({ bot, x: event.clientX, y: event.clientY });
  };
  const membersOf = (group: BotGroup) => group.members.flatMap((id) => all.filter((bot) => bot.id === id));
  const openGroup = useMutation({
    mutationFn: (groupId: string) => apiRequest<{ workspaceId: string }>(`/bot-grupos/${groupId}/abrir`, { method: "POST" }),
    onSuccess: ({ workspaceId }) => void goTo(workspaceId),
  });
  const navigate = useNavigate();
  // Abrir el chat del bot: su workspace (el servidor lo crea si falta) y el cursor en el compositor.
  const goTo = async (workspaceId: string) => {
    await navigate({ to: "/w/$workspaceId", params: { workspaceId } });
    document.getElementById("prompt")?.focus();
  };
  // Si el bot tiene chats abiertos en pestañas, el clic va al último que abriste; si ese ya no está, al último escrito.
  const openChatOf = (workspaceId: string) => {
    const tabs = useSessionTabsStore.getState().tabs.filter((tab) => tab.workspaceId === workspaceId);
    if (!tabs.length) return null;
    const last = readLastSessions()[workspaceId];
    if (last && tabs.some((tab) => tab.sessionId === last)) return last;
    const sessions = queryClient.getQueryData(sessionsQuery(workspaceId).queryKey) ?? [];
    const written = (sessionId: string) => sessions.find((session) => session.sessionId === sessionId)?.lastModified ?? 0;
    return [...tabs].sort((a, b) => written(b.sessionId) - written(a.sessionId))[0]?.sessionId ?? null;
  };
  const open = useMutation({
    mutationFn: (botId: string) => apiRequest<{ workspaceId: string }>(`/bots/${botId}/abrir`, { method: "POST" }),
    onSuccess: ({ workspaceId }, botId) => {
      const sessionId = openChatOf(workspaceId);
      if (sessionId) void navigate({ to: "/w/$workspaceId/s/$sessionId", params: { workspaceId, sessionId } });
      else void goTo(workspaceId);
      openBotPanel(botId);
    },
  });
  const openSession = (bot: Bot, session: Session) => {
    if (!bot.workspaceId) return;
    void navigate({ to: "/w/$workspaceId/s/$sessionId", params: { workspaceId: bot.workspaceId, sessionId: session.sessionId } });
    openBotPanel(bot.id);
  };
  const waiting = all.filter((bot) => bot.state === "wait" || liveOf(runs, bot)?.state === "approval").length;
  const stateOf = (bot: Bot) => {
    const live = liveOf(runs, bot);
    return live?.state === "approval" ? "wait" : live?.state === "working" ? "work" : (bot.state ?? "idle");
  };
  const scroller = useStripScroll(`${prefs.view}:${list.length + groups.length}`);
  const newButton = (
    <button type="button" className="bots-strip-item is-new" title="Nuevo bot" aria-label="Nuevo bot" onClick={() => setModal({ kind: "create", draft: null })}>
      <span className="bots-strip-add">
        <AddIcon />
      </span>
      <span className="bots-strip-name">{all.length ? "Nuevo" : "Crear bot"}</span>
    </button>
  );
  return (
    <>
      {prefs.view === "compacta" ? (
        // «Compacta» (como la de Orca): una línea con las caras y su estado; la flecha despliega las mascotas.
        <div className="bots-strip-label is-compact">
          <button type="button" className="bots-compact-toggle" aria-expanded={prefs.isCompactOpen} onClick={() => prefs.set({ isCompactOpen: !prefs.isCompactOpen })}>
            <ChevronIcon />
            <span>Bots</span>
          </button>
          <span className="bots-compact-faces" role="list" aria-label="Bots">
            {list.slice(0, COMPACT_FACES).map((bot) => {
              const state = stateOf(bot);
              const label = state === "wait" ? `${bot.name} te necesita` : state === "work" ? `${bot.name} está trabajando` : `Abrir a ${bot.name}`;
              return (
                <button key={bot.id} type="button" role="listitem" className="bots-compact-face" data-state={state} data-paused={bot.active === false || undefined} style={{ background: bot.color ?? BOT_DEFAULT_COLOR }} aria-label={label} data-tip={label} onContextMenu={openMenu(bot)} onClick={() => open.mutate(bot.id)}>
                  <img src={botImage(bot)} alt="" />
                  {state === "wait" ? <i className="bots-compact-badge is-wait" aria-hidden="true">?</i> : state === "work" ? <i className="bots-compact-badge is-work" aria-hidden="true" /> : null}
                </button>
              );
            })}
            {list.length > COMPACT_FACES ? <span className="bots-compact-more">+{list.length - COMPACT_FACES}</span> : null}
          </span>
          <BotsOptionsMenu />
          <BotsAddMenu onBlank={() => setModal({ kind: "create", draft: null })} onTemplates={() => setModal({ kind: "templates" })} onGroup={() => setModal({ kind: "group" })} />
        </div>
      ) : (
        <div className="bots-strip-label">
          <span>Bots</span>
          <span className={waiting ? "is-wait" : undefined}>{waiting ? `${waiting} te necesita${waiting > 1 ? "n" : ""}` : all.length ? String(all.length) : ""}</span>
          <BotsOptionsMenu />
          <BotsAddMenu onBlank={() => setModal({ kind: "create", draft: null })} onTemplates={() => setModal({ kind: "templates" })} onGroup={() => setModal({ kind: "group" })} />
        </div>
      )}
      {prefs.view === "compacta" && !prefs.isCompactOpen ? null : prefs.view === "lista" ? (
        <div className="bots-list" role="list" aria-label="Bots">
          {list.map((bot) => {
            const live = liveOf(runs, bot);
            const liveTitle = live ? sessionsOf(bot).find((session) => session.sessionId === live.sessionId)?.title || live.title || "un chat" : "";
            const status = live?.state === "approval" ? `Te necesita en ${liveTitle}` : live ? `Respondiendo en ${liveTitle}` : bot.active === false ? "Pausado" : sessionsOf(bot)[0] ? `Activo ${relativeTime(sessionsOf(bot)[0]!.lastModified)}` : "Sin chats todavía";
            const staleMs = (bot.staleDays ?? 5) * DAY_MS;
            const chats = sessionsOf(bot).filter((session) => !(prefs.hideSleeping && Date.now() - session.lastModified > staleMs)).slice(0, LIST_CHATS);
            return (
              <div key={bot.id} role="listitem" className="bots-list-bot" data-state={stateOf(bot)} data-paused={bot.active === false || undefined} {...listDrag(bot.id)} onContextMenu={openMenu(bot)}>
                <button type="button" className="bots-list-head" onClick={() => open.mutate(bot.id)} title={open.error && open.variables === bot.id ? `${bot.name}: ${open.error.message}` : `Abrir a ${bot.name}`}>
                  <span className="bots-list-mascot" style={{ background: bot.color ?? BOT_DEFAULT_COLOR }}>
                    <img src={botImage(bot)} alt="" />
                  </span>
                  <span className="bots-list-text">
                    <strong>{bot.name}</strong>
                    <em>{status}</em>
                  </span>
                </button>
                <button
                  type="button"
                  className="bots-list-menu"
                  aria-label={`Opciones de ${bot.name}`}
                  aria-haspopup="menu"
                  aria-expanded={menu?.bot.id === bot.id}
                  onClick={(event) => {
                    const rect = event.currentTarget.getBoundingClientRect();
                    setMenu(menu?.bot.id === bot.id ? null : { bot, x: rect.left, y: rect.bottom + 6 });
                  }}
                >
                  <ChevronIcon />
                </button>
                <button type="button" className="bots-list-chat is-home" onClick={() => open.mutate(bot.id)}>
                  <HomeChatIcon />
                  <span>Inicio</span>
                </button>
                {chats.map((session) => (
                  <div key={session.sessionId} className="bots-list-chat-row">
                    <button type="button" className="bots-list-chat" aria-current={session.sessionId === currentSessionId ? "page" : undefined} data-live={live?.sessionId === session.sessionId ? live.state : undefined} onClick={() => openSession(bot, session)}>
                      <ChatIcon />
                      <span>{session.title || "Chat sin título"}</span>
                      <time>{relativeTime(session.lastModified).replace("hace ", "")}</time>
                    </button>
                    {live?.sessionId === session.sessionId ? null : (
                      <span className="bots-list-chat-actions">
                        <button type="button" className="bots-list-chat-archive" onClick={() => archiveChat(bot, session)} aria-label={`Archivar «${session.title || "Chat sin título"}»`} title="Archivar chat">
                          <ArchiveIcon />
                        </button>
                        <button type="button" className="bots-list-chat-archive is-delete" onClick={() => void deleteChat(bot, session)} aria-label={`Borrar «${session.title || "Chat sin título"}»`} title="Borrar chat">
                          <TrashIcon />
                        </button>
                      </span>
                    )}
                  </div>
                ))}
              </div>
            );
          })}
          {groups.map((group) => {
            const members = membersOf(group);
            const isOpen = group.workspaceId === currentWorkspaceId;
            return (
              <div key={group.id} role="listitem" className="bots-list-bot is-group" aria-current={isOpen ? "page" : undefined}>
                <button type="button" className="bots-list-head" onClick={() => openGroup.mutate(group.id)} title={openGroup.error && openGroup.variables === group.id ? `${group.name}: ${openGroup.error.message}` : `Abrir la sala de ${group.name}`}>
                  <GroupFaces bots={members} size="sm" />
                  <span className="bots-list-text">
                    <strong>{group.name}</strong>
                    <em>{members.map((bot) => bot.name).join(", ")}</em>
                  </span>
                </button>
              </div>
            );
          })}
          {!all.length && !groups.length ? (
            <button type="button" className="bots-list-new" onClick={() => setModal({ kind: "create", draft: null })}>
              <AddIcon />
              Crear bot
            </button>
          ) : null}
        </div>
      ) : (
        <div className="bots-strip-wrap" data-fade-left={scroller.canLeft || undefined} data-fade-right={scroller.canRight || undefined}>
        <div className="bots-strip" role="list" aria-label="Bots" ref={scroller.ref} onScroll={scroller.update}>
          {list.map((bot) => (
            <button key={bot.id} type="button" role="listitem" className="bots-strip-item" data-state={stateOf(bot)} data-paused={bot.active === false || undefined} {...stripDrag(bot.id)} onContextMenu={openMenu(bot)} title={open.error && open.variables === bot.id ? `${bot.name}: ${open.error.message}` : `Abrir a ${bot.name}`} onClick={() => open.mutate(bot.id)}>
              <span className="bots-strip-mascot" style={{ background: bot.color ?? BOT_DEFAULT_COLOR }}>
                <img src={botImage(bot)} alt="" />
              </span>
              <span className="bots-strip-name">{bot.name}</span>
            </button>
          ))}
          {groups.map((group) => (
            <button key={group.id} type="button" role="listitem" className="bots-strip-item is-group" title={`Abrir la sala de ${group.name}`} onClick={() => openGroup.mutate(group.id)}>
              <GroupFaces bots={membersOf(group)} size="md" />
              <span className="bots-strip-name">{group.name}</span>
            </button>
          ))}
          {newButton}
        </div>
        {scroller.canLeft ? (
          <button type="button" className="bots-strip-arrow is-left" aria-label="Ver bots anteriores" onClick={() => scroller.scroll(-1)}>
            <ChevronIcon />
          </button>
        ) : null}
        {scroller.canRight ? (
          <button type="button" className="bots-strip-arrow is-right" aria-label="Ver más bots" onClick={() => scroller.scroll(1)}>
            <ChevronIcon />
          </button>
        ) : null}
        </div>
      )}
      <TeamsSidebar />
      <EspacioLink />
      <KbLink />
      <ArtefactosLink />
      <ProyectosLink />
      <div className="bots-strip-label is-workspaces">
        <span>Workspaces</span>
        <SidebarViewToggle />
        <button type="button" className="bots-strip-options" aria-label="Nueva categoría" data-tip="Nueva categoría" onClick={() => useSidebarPrefsStore.getState().openCategoryDialog({ mode: "new" })}>
          <PlusIcon />
        </button>
      </div>
      {menu ? <BotContextMenu anchor={menu} onClose={() => setMenu(null)} /> : null}
      {modal?.kind === "create" && <BotCreateDialog key={modal.draft?.fromWorkspace?.id ?? modal.draft?.name ?? "blank"} initial={modal.draft} onClose={() => setModal(null)} onTemplates={() => setModal({ kind: "templates" })} onCreated={(workspaceId) => void goTo(workspaceId)} />}
      {modal?.kind === "group" && <BotGroupDialog onClose={() => setModal(null)} onCreated={(workspaceId) => void goTo(workspaceId)} />}
      {modal?.kind === "templates" && <BotTemplatesDialog onClose={() => setModal(null)} onPick={(draft) => setModal({ kind: "create", draft })} />}
    </>
  );
};

/** Cambia la vista del sidebar entre workspaces por categoría y chats sueltos (lo mismo que Ajustes → Barra lateral → Vista). */
const SidebarViewToggle = () => {
  const isChats = useAppearanceStore((state) => state.values.sidebarView === "chats");
  const setAppearance = useAppearanceStore((state) => state.setAppearance);
  const label = isChats ? "Ver por workspace" : "Ver solo chats";
  return (
    <button type="button" className="bots-strip-options is-view" aria-label={label} data-tip={label} onClick={() => setAppearance({ sidebarView: isChats ? "workspaces" : "chats" })}>
      {isChats ? <CategoryIcon /> : <ChatIcon />}
    </button>
  );
};

/** Flechas de la tira de bots: aparecen solo cuando hay bots fuera de la vista a ese lado. */
function useStripScroll(key: string) {
  const ref = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ canLeft: false, canRight: false });
  const update = () => {
    const el = ref.current;
    if (!el) return;
    const canLeft = el.scrollLeft > 2;
    const canRight = el.scrollLeft + el.clientWidth < el.scrollWidth - 2;
    setEdges((prev) => (prev.canLeft === canLeft && prev.canRight === canRight ? prev : { canLeft, canRight }));
  };
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    // La rueda vertical mueve la tira de lado; en los bordes deja pasar el scroll a la barra.
    const onWheel = (event: WheelEvent) => {
      if (event.ctrlKey || Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;
      const delta = event.deltaMode === 1 ? event.deltaY * 32 : event.deltaY;
      const max = el.scrollWidth - el.clientWidth;
      if (max <= 0 || (delta < 0 && el.scrollLeft <= 0) || (delta > 0 && el.scrollLeft >= max - 1)) return;
      event.preventDefault();
      el.scrollLeft += delta;
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      observer.disconnect();
      el.removeEventListener("wheel", onWheel);
    };
  }, [key]);
  const scroll = (direction: 1 | -1) => ref.current?.scrollBy({ left: direction * ref.current.clientWidth * 0.8, behavior: "smooth" });
  return { ref, update, scroll, ...edges };
}
