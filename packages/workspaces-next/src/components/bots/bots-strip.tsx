import { useMutation, useQueries, useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { type CSSProperties, type ReactNode, useEffect, useRef, useState } from "react";
import { useShallow } from "zustand/react/shallow";
import { apiRequest } from "@/api/client";
import { sessionsQuery } from "@/api/queries";
import type { Run, Session } from "@/api/types";
import { useCurrentSessionId } from "@/hooks/use-current-workspace";
import { useRunsStore } from "@/live/runs-store";
import { relativeTime } from "@/utils/relative-time";
import { BotCreateDialog } from "./bot-create-dialog";
import { CategoryIcon, ChatIcon, ChevronIcon, HomeChatIcon, ListViewIcon, MoonIcon, PauseIcon, SettingsLinesIcon } from "./bot-icons";
import { type Bot, BOT_DEFAULT_COLOR, botImage, botsQuery, openBotPanel } from "./bots-query";
import { type BotsSort, useBotsViewStore } from "./bots-view-store";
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

// Lo que el bot hace ahora, de sus corridas en vivo: te necesita gana a trabajando.
const liveOf = (runs: Run[], bot: Bot) => {
  const own = runs.filter((run) => bot.workspaceId && run.workspaceId === bot.workspaceId);
  return own.find((run) => run.state === "approval") ?? own.find((run) => run.state === "working") ?? null;
};

export const BotsStrip = () => {
  const bots = useQuery(botsQuery);
  const prefs = useBotsViewStore(useShallow((state) => ({ view: state.view, sort: state.sort, hidePaused: state.hidePaused, hideSleeping: state.hideSleeping })));
  const runs = useRunsStore(useShallow((state) => Object.values(state.runs).filter((run) => run.state === "working" || run.state === "approval")));
  const currentSessionId = useCurrentSessionId();
  const all = bots.data?.bots ?? [];
  const needsSessions = prefs.view === "lista" || prefs.sort === "reciente";
  const sessionLists = useQueries({ queries: all.map((bot) => ({ ...sessionsQuery(bot.workspaceId ?? ""), enabled: needsSessions && Boolean(bot.workspaceId) })) });
  const sessionsOf = (bot: Bot): Session[] => [...(sessionLists[all.indexOf(bot)]?.data ?? [])].sort((a, b) => b.lastModified - a.lastModified);
  const lastActive = (bot: Bot) => sessionsOf(bot)[0]?.lastModified ?? (Date.parse(bot.createdAt ?? "") || 0);
  const activityRank = (bot: Bot) => ({ approval: 0, working: 1 })[liveOf(runs, bot)?.state as "approval" | "working"] ?? (bot.active === false ? 3 : 2);
  const visible = all.filter((bot) => !(prefs.hidePaused && bot.active === false));
  const list = prefs.sort === "nombre" ? visible.toSorted((a, b) => a.name.localeCompare(b.name, "es")) : prefs.sort === "reciente" ? visible.toSorted((a, b) => lastActive(b) - lastActive(a)) : prefs.sort === "actividad" ? visible.toSorted((a, b) => activityRank(a) - activityRank(b)) : visible;
  // Un solo modal a la vez: «Nuevo bot» o la galería de plantillas, que vuelve a «Nuevo bot» con lo elegido.
  const [modal, setModal] = useState<{ kind: "create"; draft: BotDraft | null } | { kind: "templates" } | null>(null);
  const navigate = useNavigate();
  // Abrir el chat del bot: su workspace (el servidor lo crea si falta) y el cursor en el compositor.
  const goTo = async (workspaceId: string) => {
    await navigate({ to: "/w/$workspaceId", params: { workspaceId } });
    document.getElementById("prompt")?.focus();
  };
  const open = useMutation({
    mutationFn: (botId: string) => apiRequest<{ workspaceId: string }>(`/bots/${botId}/abrir`, { method: "POST" }),
    onSuccess: ({ workspaceId }, botId) => {
      void goTo(workspaceId);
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
      <div className="bots-strip-label">
        <span>Bots</span>
        <span className={waiting ? "is-wait" : undefined}>{waiting ? `${waiting} te necesita${waiting > 1 ? "n" : ""}` : all.length ? String(all.length) : ""}</span>
        <BotsOptionsMenu />
      </div>
      {prefs.view === "lista" ? (
        <div className="bots-list" role="list" aria-label="Bots">
          {list.map((bot) => {
            const live = liveOf(runs, bot);
            const liveTitle = live ? sessionsOf(bot).find((session) => session.sessionId === live.sessionId)?.title || live.title || "un chat" : "";
            const status = live?.state === "approval" ? `Te necesita en ${liveTitle}` : live ? `Respondiendo en ${liveTitle}` : bot.active === false ? "Pausado" : sessionsOf(bot)[0] ? `Activo ${relativeTime(sessionsOf(bot)[0]!.lastModified)}` : "Sin chats todavía";
            const staleMs = (bot.staleDays ?? 5) * DAY_MS;
            const chats = sessionsOf(bot).filter((session) => !(prefs.hideSleeping && Date.now() - session.lastModified > staleMs)).slice(0, LIST_CHATS);
            return (
              <div key={bot.id} role="listitem" className="bots-list-bot" data-state={stateOf(bot)}>
                <button type="button" className="bots-list-head" onClick={() => open.mutate(bot.id)} title={open.error && open.variables === bot.id ? `${bot.name}: ${open.error.message}` : `Abrir a ${bot.name}`}>
                  <span className="bots-list-mascot" style={{ background: bot.color ?? BOT_DEFAULT_COLOR }}>
                    <img src={botImage(bot)} alt="" />
                  </span>
                  <span className="bots-list-text">
                    <strong>{bot.name}</strong>
                    <em>{status}</em>
                  </span>
                </button>
                <button type="button" className="bots-list-chat is-home" onClick={() => open.mutate(bot.id)}>
                  <HomeChatIcon />
                  <span>Inicio</span>
                </button>
                {chats.map((session) => (
                  <button key={session.sessionId} type="button" className="bots-list-chat" aria-current={session.sessionId === currentSessionId ? "page" : undefined} data-live={live?.sessionId === session.sessionId ? live.state : undefined} onClick={() => openSession(bot, session)}>
                    <ChatIcon />
                    <span>{session.title || "Chat sin título"}</span>
                    <time>{relativeTime(session.lastModified).replace("hace ", "")}</time>
                  </button>
                ))}
              </div>
            );
          })}
          <button type="button" className="bots-list-new" onClick={() => setModal({ kind: "create", draft: null })}>
            <AddIcon />
            {all.length ? "Nuevo bot" : "Crear bot"}
          </button>
        </div>
      ) : (
        <div className="bots-strip" role="list" aria-label="Bots">
          {list.map((bot) => (
            <button key={bot.id} type="button" role="listitem" className="bots-strip-item" data-state={stateOf(bot)} title={open.error && open.variables === bot.id ? `${bot.name}: ${open.error.message}` : `Abrir a ${bot.name}`} onClick={() => open.mutate(bot.id)}>
              <span className="bots-strip-mascot" style={{ background: bot.color ?? BOT_DEFAULT_COLOR }}>
                <img src={botImage(bot)} alt="" />
              </span>
              <span className="bots-strip-name">{bot.name}</span>
            </button>
          ))}
          {newButton}
        </div>
      )}
      <div className="bots-strip-label is-workspaces">
        <span>Workspaces</span>
      </div>
      {modal?.kind === "create" && <BotCreateDialog key={modal.draft?.name ?? "blank"} initial={modal.draft} onClose={() => setModal(null)} onTemplates={() => setModal({ kind: "templates" })} onCreated={(workspaceId) => void goTo(workspaceId)} />}
      {modal?.kind === "templates" && <BotTemplatesDialog onClose={() => setModal(null)} onPick={(draft) => setModal({ kind: "create", draft })} />}
    </>
  );
};
