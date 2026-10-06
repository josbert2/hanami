import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { Fragment, useCallback, useEffect, useMemo } from "react";
import { useShallow } from "zustand/react/shallow";
import { profilesQuery, sessionsQuery, workspacesQuery } from "@/api/queries";
import type { Session, Workspace } from "@/api/types";
import { UNREAD_GRACE_MS } from "@/constants";
import { useCurrentSessionId, useCurrentWorkspaceId } from "@/hooks/use-current-workspace";
import { useNow } from "@/hooks/use-now";
import { savePref } from "@/utils/save-pref";
import { sessionToOpen } from "@/utils/session-to-open";
import { useRunsStore } from "@/live/runs-store";
import { useSidebarPrefsStore } from "@/stores/sidebar-prefs-store";
import { GroupHeader } from "./group-header";
import { SessionSublist } from "./session-sublist";
import { groupWorkspaces, type WorkspaceGroup } from "./group-workspaces";
import { WorkspaceRow } from "./workspace-row";
import { workspaceRunState } from "./workspace-status";

const unreadCountOf = (workspace: Workspace, seenSessions: Record<string, number>) => {
  const archived = new Set(workspace.archivedSessions ?? []);
  return (workspace.recentSessions ?? []).filter((session) => !archived.has(session.id) && seenSessions[session.id] !== undefined && session.mtime > (seenSessions[session.id] ?? 0) + UNREAD_GRACE_MS).length;
};

// The open workspace's count leaves out the sessions from before it existed (they wait under "Anteriores").
const currentSessionCount = (workspace: Workspace, sessions: Session[]) => {
  const createdAt = Date.parse(workspace.createdAt ?? "") || 0;
  return createdAt ? sessions.filter((session) => session.lastModified >= createdAt).length : sessions.length;
};

export const WorkspaceList = () => {
  const workspaces = useQuery(workspacesQuery);
  const profiles = useQuery(profilesQuery);
  const live = useRunsStore(useShallow((store) => ({ runs: store.runs, finishedRuns: store.finishedRuns, permissions: store.permissions })));
  const { appearance, collapsedGroups, groupOrder, seenSessions, sessionsCollapsed, toggleGroup, toggleSessions, noteSessionsBaseline } = useSidebarPrefsStore();
  const now = useNow();
  const navigate = useNavigate();
  const currentWorkspaceId = useCurrentWorkspaceId();
  const currentSessionId = useCurrentSessionId();
  const sessions = useQuery({ ...sessionsQuery(currentWorkspaceId ?? ""), enabled: Boolean(currentWorkspaceId) });

  useEffect(() => {
    if (sessions.data) noteSessionsBaseline(sessions.data);
  }, [sessions.data, noteSessionsBaseline]);

  const openWorkspace = useCallback(
    async (workspaceId: string) => {
      savePref("lens-ws-current", workspaceId);
      const sessionId = await sessionToOpen(workspaceId);
      if (sessionId) void navigate({ to: "/w/$workspaceId/s/$sessionId", params: { workspaceId, sessionId } });
      else void navigate({ to: "/w/$workspaceId", params: { workspaceId } });
    },
    [navigate],
  );
  const openSession = useCallback(
    (sessionId: string) => currentWorkspaceId && void navigate({ to: "/w/$workspaceId/s/$sessionId", params: { workspaceId: currentWorkspaceId, sessionId } }),
    [navigate, currentWorkspaceId],
  );

  const shown = useMemo(() => {
    const ids = profiles.data?.profiles.find((profile) => profile.id === profiles.data.activeId)?.workspaceIds;
    const all = workspaces.data ?? [];
    return Array.isArray(ids) ? all.filter((workspace) => ids.includes(workspace.id)) : all;
  }, [workspaces.data, profiles.data]);

  const { top, bottom } = useMemo(() => groupWorkspaces({ workspaces: shown, isGrouped: appearance.grouping !== "off", groupOrder, live, now, currentWorkspaceId }), [shown, appearance.grouping, groupOrder, live, now, currentWorkspaceId]);

  const renderGroup = (group: WorkspaceGroup) => {
    const isExpanded = !collapsedGroups.includes(group.name);
    return (
      <Fragment key={group.name}>
        <GroupHeader group={group.name} count={group.workspaces.length} isExpanded={isExpanded} onToggle={() => toggleGroup(group.name)} />
        {isExpanded
          ? group.workspaces.map((workspace) => {
              const isCurrent = workspace.id === currentWorkspaceId;
              const currentSessions = isCurrent ? (sessions.data ?? []) : [];
              return (
                <Fragment key={workspace.id}>
              <WorkspaceRow
                workspace={workspace}
                runState={workspaceRunState(live, workspace.id)}
                live={live}
                now={now}
                isCurrent={isCurrent}
                showTip={["rail", "both"].includes(appearance.compact)}
                unread={appearance.unreadMode === "off" ? 0 : unreadCountOf(workspace, seenSessions)}
                unreadAsDot={appearance.unreadMode === "dot"}
                sessionCount={isCurrent ? currentSessionCount(workspace, currentSessions) : (workspace.sessionCount ?? 0)}
                sessionsToggle={isCurrent && currentSessions.length ? { isCollapsed: sessionsCollapsed, onToggle: toggleSessions } : null}
                onOpen={openWorkspace}
              />
              {isCurrent && currentSessions.length && !sessionsCollapsed ? <SessionSublist workspace={workspace} sessions={currentSessions} currentSessionId={currentSessionId} now={now} onOpen={openSession} /> : null}
                </Fragment>
              );
            })
          : null}
      </Fragment>
    );
  };

  return (
    <nav className="workspace-list" id="workspace-list" aria-label="Workspaces">
      {top.map(renderGroup)}
      {bottom.length ? <div className="sidebar-bottom-groups">{bottom.map(renderGroup)}</div> : null}
    </nav>
  );
};
