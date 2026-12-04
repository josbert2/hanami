import { CardHoverPill } from "./card-hover-pill";
import { useQuery } from "@tanstack/react-query";
import { WorkspaceListSkeleton } from "@/components/shell/app-skeletons";
import { useNavigate } from "@tanstack/react-router";
import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useShallow } from "zustand/react/shallow";
import { profilesQuery, sessionsQuery, workspacesQuery } from "@/api/queries";
import { profileWorkspaces } from "@/utils/profile-workspaces";
import type { Session, Workspace } from "@/api/types";
import { ARCHIVED_GROUP, ARCHIVED_OPEN_KEY, DEFAULT_CATEGORIES, PINNED_GROUP, UNGROUPED_GROUP, UNREAD_GRACE_MS } from "@/constants";
import { useCurrentSessionId, useCurrentWorkspaceId } from "@/hooks/use-current-workspace";
import { useFaviconIds } from "@/hooks/use-favicon";
import { useNow } from "@/hooks/use-now";
import { useDialogsStore } from "@/components/dialogs/dialogs-store";
import { useAgentationStore } from "@/components/settings/integrations/agentation-store";
import { useBackgroundStore } from "@/live/background-store";
import { useRunsStore } from "@/live/runs-store";
import { useSidebarPrefsStore } from "@/stores/sidebar-prefs-store";
import { useAppearanceStore } from "@/components/settings/appearance/appearance-store";
import { ChatList } from "./chat-list";
import { GroupHeader } from "./group-header";
import { SettingsLinesIcon } from "@/components/bots/bot-icons";
import { useWorkspaceDrop } from "./use-workspace-drop";
import { GroupContextMenu, type GroupMenuAnchor } from "./group-context-menu";
import { SessionSublist } from "./session-sublist";
import { useSidebarActionsStore } from "./sidebar-actions-store";
import { SnoozeMenu } from "./snooze-menu";
import { WorkspaceContextMenu } from "./workspace-context-menu";
import { useAutoArchive } from "./use-auto-archive";
import { useGroupSort } from "./use-group-sort";
import { useOpenWorkspace } from "./use-open-workspace";
import { useSaveWorkspaceField } from "./use-save-workspace-field";
import { groupWorkspaces, type WorkspaceGroup } from "./group-workspaces";
import { WorkspaceRow } from "./workspace-row";
import { WorktreeRow } from "./worktree-row";
import { isIdleWorkspace, isQuietWorkspace, workspaceLiveInfo, workspaceRunState } from "./workspace-status";

// Unread sessions from the summary's newest ones; the open workspace counts from its live list and never counts the
// open session.
const unreadCountOf = (workspace: Workspace, seenSessions: Record<string, number>, current: { sessions: Session[]; sessionId: string | null } | null) => {
  const archived = new Set(workspace.archivedSessions ?? []);
  const isNewer = (sessionId: string, mtime: number) => seenSessions[sessionId] !== undefined && mtime > (seenSessions[sessionId] ?? 0) + UNREAD_GRACE_MS;
  if (current) return current.sessions.filter((session) => session.sessionId !== current.sessionId && !archived.has(session.sessionId) && isNewer(session.sessionId, session.lastModified)).length;
  return (workspace.recentSessions ?? []).filter((session) => !archived.has(session.id) && isNewer(session.id, session.mtime)).length;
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
  // Workspaces with agents still working in the background after their session's turn ended.
  const agentWorkspaceIds = useBackgroundStore(useShallow((store) => [...new Set(Object.values(store.bySession).filter((entry) => entry.tasks.length).map((entry) => entry.workspaceId))].sort()));
  const { appearance, collapsedGroups, groupOrder, customCategories, categoryStyles, seenSessions, sessionsCollapsed, toggleGroup, toggleSessions, noteSessionsBaseline, markSessionSeen } = useSidebarPrefsStore(
    useShallow((store) => ({
      appearance: store.appearance,
      collapsedGroups: store.collapsedGroups,
      groupOrder: store.groupOrder,
      customCategories: store.customCategories,
      categoryStyles: store.categoryStyles,
      seenSessions: store.seenSessions,
      sessionsCollapsed: store.sessionsCollapsed,
      toggleGroup: store.toggleGroup,
      toggleSessions: store.toggleSessions,
      noteSessionsBaseline: store.noteSessionsBaseline,
      markSessionSeen: store.markSessionSeen,
    })),
  );
  const now = useNow();
  const [groupMenu, setGroupMenu] = useState<GroupMenuAnchor | null>(null);
  const onTop = useMemo(() => Object.entries(categoryStyles).flatMap(([name, style]) => (style.onTop ? [name] : [])), [categoryStyles]);
  const workspaceDrop = useWorkspaceDrop();
  const closeGroupMenu = useCallback(() => setGroupMenu(null), []);
  const navigate = useNavigate();
  const currentWorkspaceId = useCurrentWorkspaceId();
  const currentSessionId = useCurrentSessionId();
  const sessions = useQuery({ ...sessionsQuery(currentWorkspaceId ?? ""), enabled: Boolean(currentWorkspaceId) });
  const justPinnedId = useSidebarActionsStore((store) => store.justPinnedId);
  const pendingAnnotations = useAgentationStore((store) => store.pending);
  const openWorkspaceSettings = useDialogsStore((store) => store.openWorkspaceSettings);
  const { mutate: saveField } = useSaveWorkspaceField();
  const groupSort = useGroupSort();
  // Narrow sidebar (session tabs on): only the Mochis show, so the name goes in the tooltip.
  const miniListRef = useRef<HTMLElement | null>(null);
  const isMini = useAppearanceStore((state) => state.values.sessionTabs === "on" && state.values.sidebarMini !== "off");
  const sidebarView = useAppearanceStore((state) => state.values.sidebarView);

  useEffect(() => {
    if (sessions.data) noteSessionsBaseline(sessions.data);
  }, [sessions.data, noteSessionsBaseline]);

  useAutoArchive({ workspaceId: currentWorkspaceId, sessionId: currentSessionId, sessions: sessions.data, isFetching: sessions.isFetching });

  // The open session is read: on opening it, on every refresh of the list while it stays open, and on leaving it.
  const openSessionData = sessions.data?.find((session) => session.sessionId === currentSessionId);
  useEffect(() => {
    if (!currentSessionId) return;
    markSessionSeen({ sessionId: currentSessionId, lastModified: openSessionData?.lastModified });
    return () => markSessionSeen({ sessionId: currentSessionId });
  }, [currentSessionId, openSessionData?.lastModified, markSessionSeen]);

  const openWorkspaceAsync = useOpenWorkspace();
  const openWorkspace = useCallback((workspaceId: string) => void openWorkspaceAsync(workspaceId), [openWorkspaceAsync]);
  const openSession = useCallback(
    (sessionId: string) => currentWorkspaceId && void navigate({ to: "/w/$workspaceId/s/$sessionId", params: { workspaceId: currentWorkspaceId, sessionId } }),
    [navigate, currentWorkspaceId],
  );

  const onTogglePin = useCallback(
    (workspaceId: string) => {
      const workspace = workspaces.data?.find((candidate) => candidate.id === workspaceId);
      if (!workspace) return;
      if (!workspace.pinned) useSidebarActionsStore.getState().popPin(workspace.id);
      saveField({ workspaceId, changes: { pinned: !workspace.pinned } });
    },
    [workspaces.data, saveField],
  );

  const shown = useMemo(() => {
    const list = profiles.data?.profiles ?? [];
    // Los workspaces de los bots no van acá: los bots tienen su fila de mascotas arriba.
    return profileWorkspaces(list.find((profile) => profile.id === profiles.data?.activeId), list, workspaces.data ?? []).filter((workspace) => !workspace.bot && !workspace.project);
  }, [workspaces.data, profiles.data]);

  // Worktrees hang from their project (its row, not its group), like Orca; the narrow bar has no room for the tree,
  // so there they stay plain rows. One whose project is gone or archived shows as a workspace of its own.
  const worktreesOf = useMemo(() => {
    const parents = new Set(shown.filter((workspace) => !workspace.archived && !workspace.worktreeOf).map((workspace) => workspace.id));
    const byParent = new Map<string, Workspace[]>();
    if (isMini) return byParent;
    for (const workspace of shown) if (workspace.worktreeOf && !workspace.archived && parents.has(workspace.worktreeOf)) byParent.set(workspace.worktreeOf, [...(byParent.get(workspace.worktreeOf) ?? []), workspace]);
    return byParent;
  }, [shown, isMini]);
  const isHanging = useCallback((workspace: Workspace) => Boolean(workspace.worktreeOf && worktreesOf.get(workspace.worktreeOf)?.includes(workspace)), [worktreesOf]);

  // Emular workspaces (temporal) live apart, under their own line at the end; the rest groups as usual.
  const temporal = useMemo(() => shown.filter((workspace) => workspace.temporal && !workspace.archived), [shown]);
  const regular = useMemo(() => shown.filter((workspace) => !workspace.temporal && !isHanging(workspace)), [shown, isHanging]);
  const { top, bottom } = useMemo(() => groupWorkspaces({ workspaces: regular, isGrouped: appearance.grouping !== "off", groupOrder, customCategories, onTop, live, now, currentWorkspaceId }), [regular, appearance.grouping, groupOrder, customCategories, onTop, live, now, currentWorkspaceId]);

  const withFavicon = useFaviconIds(useMemo(() => shown.map((workspace) => workspace.id), [shown]));

  const renderRow = (workspace: Workspace) => {
    const isCurrent = workspace.id === currentWorkspaceId;
    const currentSessions = isCurrent ? (sessions.data ?? []) : [];
    // The card stays while collapsed so the sessions can fold away with an animation instead of vanishing.
    const hasSublist = Boolean(isCurrent && currentSessions.length);
    // The open workspace and its sessions read as one card (no connector lines), see sidebar-session-card.css.
    const Wrap = hasSublist ? "div" : Fragment;
    return (
      <Wrap key={workspace.id} {...(hasSublist && { className: sessionsCollapsed ? "ws-open-card is-collapsed" : "ws-open-card" })}>
        {hasSublist ? <CardHoverPill /> : null}
        <WorkspaceRow
          workspace={workspace}
          runState={workspaceRunState(live, workspace.id)}
          {...workspaceLiveInfo(live, workspace.id)}
          hasBackgroundAgents={agentWorkspaceIds.includes(workspace.id)}
          now={now}
          isCurrent={isCurrent}
          showTip={isMini || ["rail", "both"].includes(appearance.compact)}
          unread={appearance.unreadMode === "off" ? 0 : unreadCountOf(workspace, seenSessions, isCurrent && sessions.data ? { sessions: sessions.data, sessionId: currentSessionId } : null)}
          unreadAsDot={appearance.unreadMode === "dot"}
          annotations={pendingAnnotations[workspace.id] ?? 0}
          sessionCount={isCurrent ? currentSessionCount(workspace, currentSessions) : (workspace.sessionCount ?? 0)}
          sessionsToggle={isCurrent && currentSessions.length ? { isCollapsed: sessionsCollapsed, onToggle: toggleSessions } : null}
          isPopping={justPinnedId === workspace.id}
          isQuiet={isQuietWorkspace(workspace, live, now, currentWorkspaceId)}
          onOpen={openWorkspace}
          onTogglePin={onTogglePin}
          onSettings={openWorkspaceSettings}
        />
        {hasSublist ? (
          <div className="session-collapse" inert={sessionsCollapsed}>
            <div>
              <SessionSublist workspace={workspace} sessions={currentSessions} currentSessionId={currentSessionId} now={now} onOpen={openSession} />
            </div>
          </div>
        ) : null}
        {renderWorktrees(workspace)}
      </Wrap>
    );
  };

  const renderWorktrees = (parent: Workspace) => {
    const children = worktreesOf.get(parent.id);
    if (!children?.length) return null;
    return (
      <div className="wt-tree" role="group" aria-label={`Worktrees de ${parent.name}`}>
        {children.map((child) => {
          const isCurrent = child.id === currentWorkspaceId;
          const childSessions = isCurrent ? (sessions.data ?? []) : [];
          return (
            <Fragment key={child.id}>
              <WorktreeRow workspace={child} runState={workspaceRunState(live, child.id)} isCurrent={isCurrent} onOpen={openWorkspace} />
              {isCurrent && childSessions.length && !sessionsCollapsed ? <SessionSublist workspace={child} sessions={childSessions} currentSessionId={currentSessionId} now={now} onOpen={openSession} /> : null}
            </Fragment>
          );
        })}
        <button type="button" className="wt-new" onClick={() => useSidebarActionsStore.getState().openWorktreeDialog(parent.id)}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M6 12h12M12 18V6" />
          </svg>
          Nuevo worktree
        </button>
      </div>
    );
  };

  // Yours to rename or remove: everything but the fixed ones (Fijados, En curso, En pausa, Terminados, Archivados).
  const isOwnCategory = (name: string) => appearance.grouping !== "off" && ![PINNED_GROUP, ARCHIVED_GROUP, UNGROUPED_GROUP, ...DEFAULT_CATEGORIES].includes(name);

  const renderGroup = (group: WorkspaceGroup) => {
    const isArchive = group.name === ARCHIVED_GROUP;
    const isExpanded = isArchive ? collapsedGroups.includes(ARCHIVED_OPEN_KEY) : !collapsedGroups.includes(group.name);
    return (
      <Fragment key={group.name}>
        <GroupHeader
          group={group.name}
          color={categoryStyles[group.name]?.color}
          count={group.workspaces.length}
          isExpanded={isExpanded}
          onToggle={() => !groupSort.isClickAfterDrag() && toggleGroup(isArchive ? ARCHIVED_OPEN_KEY : group.name)}
          onContextMenu={
            isOwnCategory(group.name)
              ? (event) => {
                  event.preventDefault();
                  setGroupMenu({ name: group.name, x: event.clientX, y: event.clientY });
                }
              : undefined
          }
        />
        {isArchive || appearance.grouping === "off" ? null : (
          <div className="group-config-slot">
            <button type="button" className="group-config" aria-label={`Configurar «${group.name}»`} data-tip="Configurar" onClick={() => useSidebarPrefsStore.getState().openCategoryDialog({ mode: "edit", name: group.name })}>
              <SettingsLinesIcon />
            </button>
          </div>
        )}
        {isExpanded ? group.workspaces.map(renderRow) : null}
      </Fragment>
    );
  };

  // First load: Skullet draws the list's shape until the workspaces arrive.
  if (workspaces.isPending) return <WorkspaceListSkeleton />;
  // Ajustes → Barra lateral → Vista «Chats sueltos»: una sola lista de chats en vez de los workspaces por categoría.
  if (sidebarView === "chats" && !isMini) return <ChatList workspaces={shown} />;

  const temporalSection = temporal.length ? (
    <div className="ws-temp" role="group" aria-label="Emular: se borran solos">
      <div className="ws-temp-line" role="separator" data-tip="Emular: workspaces temporales, se borran solos al día sin uso">
        <svg viewBox="0 0 16 16" width="11" height="11" aria-hidden="true">
          <path d="m2.5 13.5 7-7" />
          <path d="M9.5 1.5v2M9.5 7.5v2M6.5 4.5h-2M14.5 4.5h-2M11.6 2.4l-1.2 1.2M8.6 5.4 7.4 6.6" />
        </svg>
        <span>Emular</span>
        <em>{temporal.length}</em>
      </div>
      {temporal.map(renderRow)}
    </div>
  ) : null;

  // The narrow bar has no group headers: what moved in the last hour on top, the rest under a line with a clock, grey
  // until hovered. Archived ones stay out, like their group's header.
  if (isMini) {
    const setMiniList = (element: HTMLElement | null) => {
      miniListRef.current = element;
      groupSort.listRef.current = element;
    };
    const ordered = [...top, ...bottom].filter((group) => group.name !== ARCHIVED_GROUP).flatMap((group) => group.workspaces);
    const idle = ordered.filter((workspace) => isIdleWorkspace(workspace, live, now, currentWorkspaceId));
    const active = ordered.filter((workspace) => !idle.includes(workspace));
    // Real projects (they have a favicon) first, the rest under a thin line.
    const renderByKind = (list: Workspace[]) => {
      const projects = list.filter((workspace) => withFavicon.has(workspace.id));
      const others = list.filter((workspace) => !withFavicon.has(workspace.id));
      return (
        <>
          {projects.map(renderRow)}
          {projects.length && others.length ? <div className="ws-kind-line" role="separator" aria-label="Sin proyecto" data-tip="Sin proyecto (sin favicon)" /> : null}
          {others.map(renderRow)}
        </>
      );
    };
    return (
      <nav ref={setMiniList} className="workspace-list" id="workspace-list" aria-label="Workspaces">
        {renderByKind(active)}
        {idle.length ? (
          <>
            <div className="ws-idle-line" role="separator" aria-label="Sin actividad en la última hora" data-tip="Sin actividad en la última hora">
              <svg viewBox="0 0 24 24" width="11" height="11" aria-hidden="true">
                <circle cx="12" cy="12" r="9" />
                <path d="M12 7v5l3 2" />
              </svg>
            </div>
            <div className="ws-idle">{renderByKind(idle)}</div>
          </>
        ) : null}
        {temporalSection}
        <SnoozeMenu />
        <WorkspaceContextMenu />
      </nav>
    );
  }

  return (
    <nav ref={groupSort.listRef} className="workspace-list" id="workspace-list" aria-label="Workspaces" onPointerDown={groupSort.onPointerDown} onKeyDown={groupSort.onKeyDown} {...(appearance.grouping !== "off" ? workspaceDrop : {})}>
      {top.map(renderGroup)}
      {temporalSection}
      {bottom.length ? <div className="sidebar-bottom-groups">{bottom.map((group) => (group.name === ARCHIVED_GROUP ? <div key={group.name} className="sidebar-archived">{renderGroup(group)}</div> : renderGroup(group)))}</div> : null}
      <SnoozeMenu />
      <WorkspaceContextMenu />
      {groupMenu ? <GroupContextMenu anchor={groupMenu} onClose={closeGroupMenu} /> : null}
    </nav>
  );
};
