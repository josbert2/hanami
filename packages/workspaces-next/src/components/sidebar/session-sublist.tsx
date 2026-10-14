import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { useShallow } from "zustand/react/shallow";
import type { Session, Workspace } from "@/api/types";
import { SESSIONS_SHOWN, UNREAD_GRACE_MS } from "@/constants";
import { prefetchSession } from "@/components/thread/thread-queries";
import { useRunsStore } from "@/live/runs-store";
import { useSidebarPrefsStore } from "@/stores/sidebar-prefs-store";
import { useSidebarActionsStore } from "./sidebar-actions-store";
import { appearanceText, useAppearanceStore } from "@/components/settings/appearance/appearance-store";
import { SessionRail } from "./session-rail";
import { SessionRow } from "./session-row";
import { useSessionActions } from "./use-session-actions";

const PREWARM_COUNT = 3;

type SessionFilter = "active" | "archived" | "snoozed" | "unread";

interface SessionSublistProps {
  workspace: Workspace;
  sessions: Session[];
  currentSessionId: string | null;
  now: number;
  onOpen: (sessionId: string) => void;
  // Only the sessions whose title holds this (the Paneles column's search).
  query?: string;
}

// The open workspace's conversations, nested under it on a timeline. A workspace added on a folder with history
// shows only what started after it; the rest waits under "Anteriores".
export const SessionSublist = ({ workspace, sessions, currentSessionId, now, onOpen, query = "" }: SessionSublistProps) => {
  const { runs, permissions } = useRunsStore(useShallow((store) => ({ runs: store.runs, permissions: store.permissions })));
  const { seenSessions, unreadMode } = useSidebarPrefsStore(useShallow((store) => ({ seenSessions: store.seenSessions, unreadMode: store.appearance.unreadMode })));
  const { justPinnedId, removingSessionIds } = useSidebarActionsStore(useShallow((store) => ({ justPinnedId: store.justPinnedId, removingSessionIds: store.removingSessionIds })));
  const actions = useSessionActions(workspace.id, currentSessionId);
  const [filter, setFilter] = useState<SessionFilter>("active");
  const [showAll, setShowAll] = useState(false);
  const [showOlder, setShowOlder] = useState(false);

  const pinnedIds = new Set(workspace.pinnedSessions ?? []);
  const archivedIds = new Set(workspace.archivedSessions ?? []);
  const snoozed = workspace.snoozedSessions ?? {};
  const runBySession = new Map(Object.values(runs).filter((run) => run.sessionId).map((run) => [run.sessionId, run]));
  const createdAt = Date.parse(workspace.createdAt ?? "") || 0;
  const isSnoozed = (session: Session) => (snoozed[session.sessionId] ?? 0) > now;
  const isOlder = (session: Session) => !showOlder && Boolean(createdAt) && session.lastModified < createdAt && !pinnedIds.has(session.sessionId) && session.sessionId !== currentSessionId;
  const isUnread = (session: Session) => unreadMode !== "off" && session.sessionId !== currentSessionId && seenSessions[session.sessionId] !== undefined && session.lastModified > (seenSessions[session.sessionId] ?? 0) + UNREAD_GRACE_MS;

  const active = sessions.filter((session) => !archivedIds.has(session.sessionId) && !isSnoozed(session) && !isOlder(session));
  const archived = sessions.filter((session) => archivedIds.has(session.sessionId));
  const snoozedList = sessions.filter((session) => !archivedIds.has(session.sessionId) && isSnoozed(session));
  const unreadList = active.filter((session) => isUnread(session) && !runBySession.has(session.sessionId));
  const olderCount = sessions.filter((session) => createdAt && session.lastModified < createdAt && !archivedIds.has(session.sessionId)).length;
  const effectiveFilter = filter === "unread" && !unreadList.length ? "active" : filter;
  const source = { active, archived, snoozed: snoozedList, unread: unreadList }[effectiveFilter];
  const matching = query.trim() ? source.filter((session) => session.title.toLowerCase().includes(query.trim().toLowerCase())) : source;
  const ordered = [...matching.filter((session) => pinnedIds.has(session.sessionId)), ...matching.filter((session) => !pinnedIds.has(session.sessionId))];
  const visible = showAll ? ordered : ordered.slice(0, Math.max(SESSIONS_SHOWN, pinnedIds.size));
  const hiddenCount = ordered.length - visible.length;
  // The first rows are what you open next: their transcripts are read once the browser is idle, before any hover.
  const queryClient = useQueryClient();
  const prewarmKey = visible.slice(0, PREWARM_COUNT).map((session) => session.sessionId).join(",");
  useEffect(() => {
    if (!prewarmKey) return;
    const handle = requestIdleCallback(() => {
      for (const sessionId of prewarmKey.split(",")) if (sessionId !== currentSessionId) prefetchSession(queryClient, workspace.id, sessionId);
    });
    return () => cancelIdleCallback(handle);
  }, [prewarmKey, workspace.id, currentSessionId, queryClient]);
  const listRef = useRef<HTMLDivElement>(null);
  const isRail = useAppearanceStore((state) => appearanceText(state.values, "sessionRail") === "rail");
  const isBrowsingSide = effectiveFilter === "archived" || effectiveFilter === "snoozed";

  return (
    <div className={`session-sublist ${isRail ? "is-rail" : "is-timeline"}`} ref={listRef}>
      {isRail ? <SessionRail listRef={listRef} rowCount={visible.length} /> : null}
      {visible.length ? (
        visible.map((session, index) => (
          <SessionRow
            key={session.sessionId}
            session={session}
            index={index}
            run={runBySession.get(session.sessionId)}
            permissions={permissions}
            isCurrent={session.sessionId === currentSessionId}
            isPinned={pinnedIds.has(session.sessionId)}
            isUnread={!runBySession.has(session.sessionId) && isUnread(session)}
            snoozedUntil={isSnoozed(session) ? (snoozed[session.sessionId] ?? null) : null}
            branch={[session.gitBranch, workspace.git?.branch].find((candidate) => candidate && candidate !== "HEAD")}
            now={now}
            isPopping={justPinnedId === session.sessionId}
            isRemoving={removingSessionIds.includes(session.sessionId)}
            actions={actions}
            onOpen={onOpen}
          />
        ))
      ) : (
        <span className="session-empty">Nada por aquí.</span>
      )}
      {hiddenCount > 0 ? (
        <button type="button" className="session-more" onClick={() => setShowAll(true)}>
          Ver {hiddenCount} más
        </button>
      ) : showAll && ordered.length > SESSIONS_SHOWN ? (
        <button type="button" className="session-more" onClick={() => setShowAll(false)}>
          Ver menos
        </button>
      ) : null}
      {(unreadList.length > 0 || effectiveFilter === "unread") && !isBrowsingSide ? (
        <button type="button" className="session-more is-unread-filter" aria-pressed={effectiveFilter === "unread"} onClick={() => setFilter(effectiveFilter === "unread" ? "active" : "unread")}>
          {effectiveFilter === "unread" ? "← Ver todas" : `No leídas (${unreadList.length})`}
        </button>
      ) : null}
      {olderCount > 0 && !isBrowsingSide ? (
        <button type="button" className="session-more" onClick={() => setShowOlder((isShown) => !isShown)}>
          {showOlder ? "Ocultar las anteriores" : `Anteriores al workspace (${olderCount})`}
        </button>
      ) : null}
      {(snoozedList.length > 0 || effectiveFilter === "snoozed") && effectiveFilter !== "archived" ? (
        <button type="button" className="session-more" onClick={() => setFilter(effectiveFilter === "snoozed" ? "active" : "snoozed")}>
          {effectiveFilter === "snoozed" ? "← Volver a las activas" : `Pospuestas (${snoozedList.length})`}
        </button>
      ) : null}
      {(archived.length > 0 || effectiveFilter === "archived") && effectiveFilter !== "snoozed" ? (
        <button type="button" className="session-more" onClick={() => setFilter(effectiveFilter === "archived" ? "active" : "archived")}>
          {effectiveFilter === "archived" ? "← Volver a las activas" : `Archivadas (${archived.length})`}
        </button>
      ) : null}
    </div>
  );
};
