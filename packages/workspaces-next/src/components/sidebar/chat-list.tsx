import "@/styles/chat-list.css";
import { useQueries } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { type CSSProperties, memo, type MouseEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { sessionsQuery } from "@/api/queries";
import type { Session, Workspace } from "@/api/types";
import { PinIcon, SnoozeIcon } from "@/components/icons/session-icons";
import { useAppearanceStore } from "@/components/settings/appearance/appearance-store";
import { useCurrentSessionId } from "@/hooks/use-current-workspace";
import { useFavicon } from "@/hooks/use-favicon";
import { DONE_CHECK_PATH } from "@/components/thread/session-tab-parts";
import { useNow } from "@/hooks/use-now";
import { useRunsStore } from "@/live/runs-store";
import { relativeTime } from "@/utils/relative-time";
import { ChatContextMenu, type ChatMenuTarget, WorkspaceContextMenu, type WorkspaceMenuTarget } from "./chat-context-menu";
import { ChatFolder, ClaudeSpark, EmptyWorkspaceRow, MergeSlot, startChatDrag, suggestGroupName, useChatDrop } from "./chat-folder";
import { useChatGroupsStore } from "./chat-groups-store";
import { useSaveWorkspaceField } from "./use-save-workspace-field";
import { useSidebarActionsStore } from "./sidebar-actions-store";
import { SessionRenameInput } from "./session-rename-input";
import { SnoozeMenu } from "./snooze-menu";
import { useSessionActions } from "./use-session-actions";

// Ajustes → Apariencia → Barra lateral → Vista «Chats sueltos»: todas las sesiones de todos los workspaces en una sola
// lista bajo «Chats», las fijadas primero y después la más reciente. El workspace va en el tooltip de la fila.
const SHOWN = 40;
const DAY_MS = 86_400_000;
// Cuánto queda el lavado verde en una fila que acaba de terminar (si no es la actual, después se apaga).
const DONE_MS = 30_000;
const NEW_WORKSPACE_MS = 7 * DAY_MS;
// Filas que entran escalonadas al abrir la vista; el resto entra junto con la última.
const STAGGERED = 12;
// Sin tocar hace más de una hora (ni fijados, ni el abierto, ni trabajando): bajan al pie, plegados tras «Inactivos».
const INACTIVE_MS = 3_600_000;
const INACTIVE_OPEN_KEY = "chats-inactive-open";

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

// Trabajando: lavado azul que corre. Al terminar pasa a verde (el color se transiciona, no salta) y en las que no son la
// actual el verde dura 30 s y se apaga.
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

// tag: inside a folder of several workspaces, which one the chat is from.
const ChatRow = memo(({ chat, index, isCurrent, isLive, now, tag, onOpen, onMenu }: { chat: Chat; index: number; isCurrent: boolean; isLive: boolean; now: number; tag?: string; onOpen: (chat: Chat) => void; onMenu: (target: ChatMenuTarget) => void }) => {
  const { workspace, session, isPinned } = chat;
  const actions = useSessionActions(workspace.id, isCurrent ? session.sessionId : null);
  const isDone = useJustDone(isLive);
  const isNaming = useSidebarActionsStore((store) => store.namingSessionIds.includes(session.sessionId));
  const isRenaming = useSidebarActionsStore((store) => store.renamingSessionId === session.sessionId);
  // El favicon del proyecto si tiene (y no eligió la letra); si no, la chispa.
  const favicon = useFavicon(workspace.id, workspace.sessionRepos?.[session.sessionId] ? session.sessionId : null);
  const isFaviconOn = useAppearanceStore((state) => state.values.chatsFavicon !== "off");
  const hasFavicon = isFaviconOn && workspace.icon !== "letter" && Boolean(favicon);
  const time = isLive ? "ahora" : relativeTime(session.lastModified, now).replace(/^hace /, "");
  const state = isLive ? " is-live" : isDone ? " is-done" : "";
  return (
    <button type="button" className={`chat-row${state}`} aria-busy={isNaming || undefined} style={{ "--i": Math.min(index, STAGGERED) } as CSSProperties} aria-current={isCurrent} data-tip={workspace.name} draggable onDragStart={(event) => startChatDrag(event, workspace.id, session.sessionId)} onClick={() => onOpen(chat)} onContextMenu={(event) => {
      event.preventDefault();
      onMenu({ workspaceId: workspace.id, sessionId: session.sessionId, isPinned, anchor: event.currentTarget, x: event.clientX, y: event.clientY });
    }}>
      {hasFavicon ? <img className="chat-row-favicon" src={favicon ?? undefined} alt="" /> : <ClaudeSpark />}
      {isRenaming ? (
        <SessionRenameInput className="chat-row-title" title={session.title} onSave={(title) => actions.saveName(session.sessionId, title)} />
      ) : (
        <span className={isNaming ? "chat-row-title is-naming" : "chat-row-title"}>{isNaming ? "Buscándole nombre…" : session.title}</span>
      )}
      {isPinned ? (
        <span className="chat-row-pinned" aria-label="Fijada">
          <PinIcon />
        </span>
      ) : null}
      {tag ? <span className="chat-row-tag">{tag}</span> : null}
      {isDone ? (
        <span className="chat-row-when is-check" aria-label="Terminó">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d={DONE_CHECK_PATH} />
          </svg>
        </span>
      ) : (
        <span className="chat-row-when">{time}</span>
      )}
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
  const [menu, setMenu] = useState<ChatMenuTarget | null>(null);
  const closeMenu = useCallback(() => setMenu(null), []);
  const [workspaceMenu, setWorkspaceMenu] = useState<WorkspaceMenuTarget | null>(null);
  const closeWorkspaceMenu = useCallback(() => setWorkspaceMenu(null), []);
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
  // Groups of workspaces (variante 1 of manual-20261209-1130): each workspace's `chatGroup` on the server. Made by
  // dropping a chat on a loose chat of another workspace, or by an agent (POST /api/workspaces with parentId).
  const looseSessionIds = useChatGroupsStore((store) => store.looseSessionIds);
  const { mutate: saveField } = useSaveWorkspaceField();
  const setChatGroup = (workspaceIds: string[], chatGroup: string) => {
    for (const workspaceId of workspaceIds) saveField({ workspaceId, changes: { chatGroup } });
  };
  const [bornGroup, setBornGroup] = useState("");
  useEffect(() => {
    if (!bornGroup) return;
    const timer = setTimeout(() => setBornGroup(""), 1000);
    return () => clearTimeout(timer);
  }, [bornGroup]);
  const mergeInto = (target: Chat) => (draggedId: string, draggedSession: string) => {
    const dragged = workspaces.find((workspace) => workspace.id === draggedId);
    if (!dragged) return;
    // The target already in a group: the dragged one joins it; if not, a new one named after both.
    const name = target.workspace.chatGroup || suggestGroupName([target.workspace.name, dragged.name]);
    setChatGroup([target.workspace.id, dragged.id], name);
    useChatGroupsStore.getState().setLoose([target.session.sessionId, draggedSession], false);
    if (!target.workspace.chatGroup) setBornGroup(name);
  };
  const openNewChat = (workspaceId: string) => void navigate({ to: "/w/$workspaceId", params: { workspaceId } }).then(() => document.getElementById("prompt")?.focus());
  const groupNames = [...new Set(workspaces.flatMap((workspace) => (workspace.chatGroup ? [workspace.chatGroup] : [])))];
  // A chat is in its workspace's group unless it was taken out alone.
  const isLooseAlone = (sessionId: string) => looseSessionIds.includes(sessionId);
  const groupOfChat = (chat: Chat) => (isLooseAlone(chat.session.sessionId) ? undefined : chat.workspace.chatGroup || undefined);
  const groupOfWorkspace = (workspaceId: string) => workspaces.find((workspace) => workspace.id === workspaceId)?.chatGroup || undefined;
  // Dragged out of a folder, only that chat leaves; «Sacar todo» in its menu takes the whole workspace out.
  const looseDrop = useChatDrop((_workspaceId, sessionId) => useChatGroupsStore.getState().setLoose([sessionId], true), (workspaceId, sessionId) => Boolean(groupOfWorkspace(workspaceId)) && !isLooseAlone(sessionId));
  const folders = groupNames.map((name) => ({ name, members: workspaces.filter((workspace) => workspace.chatGroup === name), chats: shownChats.filter((chat) => groupOfChat(chat) === name) }));
  const looseChats = shownChats.filter((chat) => !groupOfChat(chat));
  // Workspaces made in the last days that have no chat yet and no group: they show too, to open their first chat.
  const emptyWorkspaces = workspaces.filter((workspace, index) => !workspace.chatGroup && results[index]?.isSuccess && !chats.some((chat) => chat.workspace.id === workspace.id) && now - Date.parse(workspace.createdAt ?? "") < NEW_WORKSPACE_MS);
  const isInactive = (chat: Chat) => !chat.isPinned && chat.session.sessionId !== currentSessionId && !liveSessions.has(chat.session.sessionId) && chat.session.lastModified < now - INACTIVE_MS;
  const activeChats = looseChats.filter((chat) => !isInactive(chat));
  const inactiveChats = looseChats.filter(isInactive);
  const [isInactiveOpen, setInactiveOpen] = useState(() => localStorage.getItem(INACTIVE_OPEN_KEY) === "1");
  const inactiveRef = useRef<HTMLDivElement>(null);
  const toggleInactive = () => {
    setInactiveOpen(!isInactiveOpen);
    // Si al abrir no caben, la lista baja con ellas cuando terminan de desplegarse.
    if (!isInactiveOpen) setTimeout(() => inactiveRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" }), 300);
    localStorage.setItem(INACTIVE_OPEN_KEY, isInactiveOpen ? "0" : "1");
  };
  const visible = showAll ? activeChats : activeChats.slice(0, SHOWN);
  const visibleInactive = showAll ? inactiveChats : inactiveChats.slice(0, SHOWN);
  const hiddenCount = activeChats.length - visible.length + (isInactiveOpen ? inactiveChats.length - visibleInactive.length : 0);
  const openChat = (chat: Chat) => void navigate({ to: "/w/$workspaceId/s/$sessionId", params: { workspaceId: chat.workspace.id, sessionId: chat.session.sessionId } });

  return (
    <nav className={`workspace-list chat-list${isEntering ? " is-entering" : ""}`} id="workspace-list" aria-label="Chats">
      {folders.length ? (
        <div className="chat-folders">
          {folders.map((folder) => (
            <ChatFolder
              key={folder.name}
              name={folder.name}
              busyIds={[...new Set(folder.chats.map((chat) => chat.workspace.id))]}
              isNew={folder.name === bornGroup}
              members={folder.members}
              count={folder.chats.length}
              hasLive={folder.chats.some((chat) => liveSessions.has(chat.session.sessionId))}
              onNewChat={openNewChat}
              onWorkspaceMenu={(workspace, event) => setWorkspaceMenu({ workspaceId: workspace.id, workspaceName: workspace.name, group: folder.name, x: event.clientX, y: event.clientY })}
              onDropChat={(workspaceId, sessionId) => {
                setChatGroup([workspaceId], folder.name);
                useChatGroupsStore.getState().setLoose([sessionId], false);
              }}
              onRename={(name) => {
                setChatGroup(folder.members.map((workspace) => workspace.id), name);
                useChatGroupsStore.getState().renameCollapsed(folder.name, name);
              }}
              onRemove={() => setChatGroup(folder.members.map((workspace) => workspace.id), "")}
            >
              {folder.chats.map((chat, index) => (
                <ChatRow key={`${chat.workspace.id}:${chat.session.sessionId}`} chat={chat} index={index} isCurrent={chat.session.sessionId === currentSessionId} isLive={liveSessions.has(chat.session.sessionId)} now={now} tag={folder.members.length > 1 ? chat.workspace.name : undefined} onOpen={openChat} onMenu={setMenu} />
              ))}
            </ChatFolder>
          ))}
        </div>
      ) : null}
      <div className={`chat-list-rows${looseDrop.isOver ? " is-drop" : ""}`} {...looseDrop.handlers}>
          {emptyWorkspaces.map((workspace) => (
            <EmptyWorkspaceRow key={workspace.id} workspace={workspace} onNewChat={openNewChat} onMenu={(target, event) => setWorkspaceMenu({ workspaceId: target.id, workspaceName: target.name, group: "", x: event.clientX, y: event.clientY })} />
          ))}
          {visible.map((chat, index) => (
            <MergeSlot key={`${chat.workspace.id}:${chat.session.sessionId}`} workspace={chat.workspace} workspaces={workspaces} onMerge={mergeInto(chat)}>
              <ChatRow chat={chat} index={index} isCurrent={chat.session.sessionId === currentSessionId} isLive={liveSessions.has(chat.session.sessionId)} now={now} onOpen={openChat} onMenu={setMenu} />
            </MergeSlot>
          ))}
          {!shownChats.length && !emptyWorkspaces.length && results.every((result) => !result.isPending) ? <p className="chat-list-empty">Todavía no hay chats.</p> : null}
          {hiddenCount > 0 ? (
            <button type="button" className="chat-list-more" onClick={() => setShowAll(true)}>
              Ver {hiddenCount} más
            </button>
          ) : null}
          {inactiveChats.length ? (
            <div ref={inactiveRef} className={isInactiveOpen ? "chat-inactive is-open" : "chat-inactive"}>
              <button type="button" className="chat-inactive-toggle" aria-expanded={isInactiveOpen} onClick={toggleInactive} data-tip="Sin tocar hace más de una hora">
                <svg viewBox="0 0 24 24" width="12" height="12" aria-hidden="true">
                  <circle cx="12" cy="12" r="9" />
                  <path d="M12 7v5l3 2" />
                </svg>
                <span>Inactivos</span>
                <em>{inactiveChats.length}</em>
                <svg viewBox="0 0 24 24" width="12" height="12" aria-hidden="true">
                  <path d={isInactiveOpen ? "m6 15 6-6 6 6" : "m6 9 6 6 6-6"} />
                </svg>
              </button>
              {/* Siempre montadas para que abran y cierren con animación; cerradas no se enfocan ni se leen. */}
              <div className="chat-inactive-rows" inert={!isInactiveOpen}>
                <div>
                  {visibleInactive.map((chat, index) => (
                    <MergeSlot key={`${chat.workspace.id}:${chat.session.sessionId}`} workspace={chat.workspace} workspaces={workspaces} onMerge={mergeInto(chat)}>
                      <ChatRow chat={chat} index={index} isCurrent={false} isLive={false} now={now} onOpen={openChat} onMenu={setMenu} />
                    </MergeSlot>
                  ))}
                </div>
              </div>
            </div>
          ) : null}
      </div>
      {menu ? (
        <ChatContextMenu
          key={`${menu.workspaceId}:${menu.sessionId}`}
          target={menu}
          groups={groupNames}
          currentGroup={groupOfWorkspace(menu.workspaceId)}
          isAlone={isLooseAlone(menu.sessionId)}
          workspaceName={workspaces.find((workspace) => workspace.id === menu.workspaceId)?.name ?? "el workspace"}
          onMove={(name) => {
            setChatGroup([menu.workspaceId], name);
            useChatGroupsStore.getState().setLoose([menu.sessionId], false);
          }}
          onLoose={(isLoose) => useChatGroupsStore.getState().setLoose([menu.sessionId], isLoose)}
          onClose={closeMenu}
        />
      ) : null}
      {workspaceMenu ? (
        <WorkspaceContextMenu
          key={workspaceMenu.workspaceId}
          target={workspaceMenu}
          groups={groupNames}
          onNewChat={() => openNewChat(workspaceMenu.workspaceId)}
          onMove={(name) => setChatGroup([workspaceMenu.workspaceId], name)}
          onClose={closeWorkspaceMenu}
        />
      ) : null}
      <SnoozeMenu />
    </nav>
  );
};
