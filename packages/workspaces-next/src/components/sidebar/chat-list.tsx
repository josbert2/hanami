import "@/styles/chat-list.css";
import { useQueries } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { type CSSProperties, memo, type MouseEvent, useEffect, useMemo, useRef, useState } from "react";
import { sessionsQuery } from "@/api/queries";
import type { Session, Workspace } from "@/api/types";
import { PinIcon, SnoozeIcon } from "@/components/icons/session-icons";
import { useAppearanceStore } from "@/components/settings/appearance/appearance-store";
import { useCurrentSessionId } from "@/hooks/use-current-workspace";
import { useFavicon } from "@/hooks/use-favicon";
import { useNow } from "@/hooks/use-now";
import { useRunsStore } from "@/live/runs-store";
import { relativeTime } from "@/utils/relative-time";
import { SnoozeMenu } from "./snooze-menu";
import { useSessionActions } from "./use-session-actions";

// Ajustes → Apariencia → Barra lateral → Vista «Chats sueltos»: todas las sesiones de todos los workspaces en una sola
// lista bajo «Chats», las fijadas primero y después la más reciente. El workspace va en el tooltip de la fila.
const SHOWN = 40;
const DAY_MS = 86_400_000;
// Cuánto queda el lavado verde en una fila que acaba de terminar (si no es la actual, después se apaga).
const DONE_MS = 4000;
// Filas que entran escalonadas al abrir la vista; el resto entra junto con la última.
const STAGGERED = 12;

interface Chat {
  workspace: Workspace;
  session: Session;
  isPinned: boolean;
}

const actionHandler = (run: (event: MouseEvent<HTMLSpanElement>) => void) => (event: MouseEvent<HTMLSpanElement>) => {
  event.preventDefault();
  event.stopPropagation();
  run(event);
};

// La chispa de Claude: quien responde en todas las sesiones.
const ClaudeSpark = () => (
  <svg className="chat-row-icon" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M12 2.5v6M12 15.5v6M2.5 12h6M15.5 12h6M5.3 5.3l4.2 4.2M14.5 14.5l4.2 4.2M18.7 5.3l-4.2 4.2M9.5 14.5l-4.2 4.2" />
  </svg>
);

// Trabajando: lavado azul que corre. Al terminar pasa a verde (el color se transiciona, no salta) y en las que no son la
// actual el verde se apaga a los pocos segundos.
const useJustDone = (isLive: boolean) => {
  const [isDone, setIsDone] = useState(false);
  const wasLive = useRef(isLive);
  useEffect(() => {
    if (wasLive.current && !isLive) setIsDone(true);
    wasLive.current = isLive;
    if (isLive) setIsDone(false);
  }, [isLive]);
  useEffect(() => {
    if (!isDone) return;
    const timer = setTimeout(() => setIsDone(false), DONE_MS);
    return () => clearTimeout(timer);
  }, [isDone]);
  return isDone;
};

const ChatRow = memo(({ chat, index, isCurrent, isLive, now, onOpen }: { chat: Chat; index: number; isCurrent: boolean; isLive: boolean; now: number; onOpen: (chat: Chat) => void }) => {
  const { workspace, session, isPinned } = chat;
  const actions = useSessionActions(workspace.id, isCurrent ? session.sessionId : null);
  const isDone = useJustDone(isLive);
  // El favicon del proyecto si tiene (y no eligió la letra); si no, la chispa.
  const favicon = useFavicon(workspace.id);
  const isFaviconOn = useAppearanceStore((state) => state.values.chatsFavicon !== "off");
  const hasFavicon = isFaviconOn && workspace.icon !== "letter" && Boolean(favicon);
  const time = isLive ? "ahora" : relativeTime(session.lastModified, now).replace(/^hace /, "");
  const state = isLive ? " is-live" : isDone ? " is-done" : "";
  return (
    <button type="button" className={`chat-row${state}`} style={{ "--i": Math.min(index, STAGGERED) } as CSSProperties} aria-current={isCurrent} data-tip={workspace.name} onClick={() => onOpen(chat)}>
      {hasFavicon ? <img className="chat-row-favicon" src={favicon ?? undefined} alt="" /> : <ClaudeSpark />}
      <span className="chat-row-title">{session.title}</span>
      {isPinned ? (
        <span className="chat-row-pinned" aria-label="Fijada">
          <PinIcon />
        </span>
      ) : null}
      <span className="chat-row-when">{time}</span>
      <span className="chat-row-actions">
        <span role="button" tabIndex={-1} aria-pressed={isPinned} aria-label={isPinned ? "Desfijar" : "Fijar arriba"} title={isPinned ? "Desfijar" : "Fijar arriba"} onClick={actionHandler(() => actions.togglePin(session.sessionId))}>
          <PinIcon />
        </span>
        <span role="button" tabIndex={-1} aria-label="Posponer" title="Posponer" onClick={actionHandler((event) => actions.snooze(session.sessionId, event.currentTarget))}>
          <SnoozeIcon />
        </span>
      </span>
    </button>
  );
});

export const ChatList = ({ workspaces: all }: { workspaces: Workspace[] }) => {
  const workspaces = useMemo(() => all.filter((workspace) => !workspace.archived && !workspace.temporal), [all]);
  const results = useQueries({ queries: workspaces.map((workspace) => ({ ...sessionsQuery(workspace.id), staleTime: 30_000 })) });
  const runs = useRunsStore((store) => store.runs);
  const currentSessionId = useCurrentSessionId();
  const navigate = useNavigate();
  const now = useNow();
  const [showAll, setShowAll] = useState(false);
  const [isEntering, setIsEntering] = useState(true);
  useEffect(() => {
    const timer = setTimeout(() => setIsEntering(false), 800);
    return () => clearTimeout(timer);
  }, []);

  const dataKey = results.map((result) => result.dataUpdatedAt).join(",");
  const chats = useMemo(() => {
    const list: Chat[] = [];
    workspaces.forEach((workspace, index) => {
      const archived = new Set(workspace.archivedSessions ?? []);
      const pinned = new Set(workspace.pinnedSessions ?? []);
      const snoozed = workspace.snoozedSessions ?? {};
      for (const session of results[index]?.data ?? []) {
        if (archived.has(session.sessionId) || (snoozed[session.sessionId] ?? 0) > Date.now()) continue;
        list.push({ workspace, session, isPinned: pinned.has(session.sessionId) });
      }
    });
    return list.sort((first, second) => Number(second.isPinned) - Number(first.isPinned) || second.session.lastModified - first.session.lastModified);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [workspaces, dataKey]);
  const liveSessions = useMemo(() => new Set(Object.values(runs).map((run) => run.sessionId)), [runs]);
  // Opciones de la barra → «Ocultar chats»: los que no se tocan hace N días no se listan (no se archivan). Los fijados,
  // el abierto y los que trabajan siempre se ven.
  const maxAgeDays = Number(useAppearanceStore((state) => state.values.chatsMaxAgeDays) ?? 0);
  const shownChats = maxAgeDays ? chats.filter((chat) => chat.isPinned || chat.session.sessionId === currentSessionId || liveSessions.has(chat.session.sessionId) || chat.session.lastModified >= now - maxAgeDays * DAY_MS) : chats;
  const visible = showAll ? shownChats : shownChats.slice(0, SHOWN);
  const openChat = (chat: Chat) => void navigate({ to: "/w/$workspaceId/s/$sessionId", params: { workspaceId: chat.workspace.id, sessionId: chat.session.sessionId } });

  return (
    <nav className={`workspace-list chat-list${isEntering ? " is-entering" : ""}`} id="workspace-list" aria-label="Chats">
      <div className="chat-list-rows">
          {visible.map((chat, index) => (
            <ChatRow key={`${chat.workspace.id}:${chat.session.sessionId}`} chat={chat} index={index} isCurrent={chat.session.sessionId === currentSessionId} isLive={liveSessions.has(chat.session.sessionId)} now={now} onOpen={openChat} />
          ))}
          {!visible.length && results.every((result) => !result.isPending) ? <p className="chat-list-empty">Todavía no hay chats.</p> : null}
          {shownChats.length > visible.length ? (
            <button type="button" className="chat-list-more" onClick={() => setShowAll(true)}>
              Ver {shownChats.length - visible.length} más
            </button>
          ) : null}
      </div>
      <SnoozeMenu />
    </nav>
  );
};
