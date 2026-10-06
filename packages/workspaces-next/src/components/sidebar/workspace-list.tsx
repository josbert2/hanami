import { useQuery } from "@tanstack/react-query";
import { Fragment, useMemo } from "react";
import { useShallow } from "zustand/react/shallow";
import { profilesQuery, workspacesQuery } from "@/api/queries";
import type { Workspace } from "@/api/types";
import { UNREAD_GRACE_MS } from "@/constants";
import { useNow } from "@/hooks/use-now";
import { useRunsStore } from "@/live/runs-store";
import { useSidebarPrefsStore } from "@/stores/sidebar-prefs-store";
import { GroupHeader } from "./group-header";
import { groupWorkspaces, type WorkspaceGroup } from "./group-workspaces";
import { WorkspaceRow } from "./workspace-row";
import { workspaceRunState } from "./workspace-status";

const unreadCountOf = (workspace: Workspace, seenSessions: Record<string, number>) => {
  const archived = new Set(workspace.archivedSessions ?? []);
  return (workspace.recentSessions ?? []).filter((session) => !archived.has(session.id) && seenSessions[session.id] !== undefined && session.mtime > (seenSessions[session.id] ?? 0) + UNREAD_GRACE_MS).length;
};

export const WorkspaceList = () => {
  const workspaces = useQuery(workspacesQuery);
  const profiles = useQuery(profilesQuery);
  const live = useRunsStore(useShallow((store) => ({ runs: store.runs, finishedRuns: store.finishedRuns, permissions: store.permissions })));
  const { appearance, collapsedGroups, groupOrder, seenSessions, toggleGroup } = useSidebarPrefsStore();
  const now = useNow();

  const shown = useMemo(() => {
    const ids = profiles.data?.profiles.find((profile) => profile.id === profiles.data.activeId)?.workspaceIds;
    const all = workspaces.data ?? [];
    return Array.isArray(ids) ? all.filter((workspace) => ids.includes(workspace.id)) : all;
  }, [workspaces.data, profiles.data]);

  const { top, bottom } = useMemo(() => groupWorkspaces({ workspaces: shown, isGrouped: appearance.grouping !== "off", groupOrder, live, now }), [shown, appearance.grouping, groupOrder, live, now]);

  const renderGroup = (group: WorkspaceGroup) => {
    const isExpanded = !collapsedGroups.includes(group.name);
    return (
      <Fragment key={group.name}>
        <GroupHeader group={group.name} count={group.workspaces.length} isExpanded={isExpanded} onToggle={() => toggleGroup(group.name)} />
        {isExpanded
          ? group.workspaces.map((workspace) => (
              <WorkspaceRow
                key={workspace.id}
                workspace={workspace}
                runState={workspaceRunState(live, workspace.id)}
                live={live}
                now={now}
                isCurrent={false}
                showTip={["rail", "both"].includes(appearance.compact)}
                unread={appearance.unreadMode === "off" ? 0 : unreadCountOf(workspace, seenSessions)}
                unreadAsDot={appearance.unreadMode === "dot"}
              />
            ))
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
