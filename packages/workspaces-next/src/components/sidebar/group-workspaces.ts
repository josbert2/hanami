import type { Workspace } from "@/api/types";
import { ARCHIVED_GROUP, BOTTOM_CATEGORIES, DEFAULT_CATEGORIES, PINNED_GROUP, UNGROUPED_GROUP } from "@/constants";
import { categoryOf, type LiveRuns } from "./workspace-status";

export interface WorkspaceGroup {
  name: string;
  workspaces: Workspace[];
}

const byGroupOrder = (groups: WorkspaceGroup[], groupOrder: string[]) =>
  groups
    .map((group, index) => ({ group, rank: group.name === PINNED_GROUP ? -1e6 : groupOrder.includes(group.name) ? groupOrder.indexOf(group.name) : 1000 + index }))
    .sort((first, second) => first.rank - second.rank)
    .map(({ group }) => group);

const leadRank = (name: string) => (name === PINNED_GROUP ? -2 : name === "En curso" ? -1 : 0);

// Pinned workspaces first, then "En curso" and your own groups; "En pausa" and "Terminados" close the list. The
// default categories always show, even empty; other empty groups don't.
export const groupWorkspaces = ({ workspaces, isGrouped, groupOrder, live, now, currentWorkspaceId }: { workspaces: Workspace[]; isGrouped: boolean; groupOrder: string[]; live: LiveRuns; now: number; currentWorkspaceId: string | null }) => {
  const groups = new Map<string, Workspace[]>();
  const archived = workspaces.filter((workspace) => workspace.archived);
  const pinned = workspaces.filter((workspace) => workspace.pinned && !workspace.archived);
  if (pinned.length) groups.set(PINNED_GROUP, pinned);
  if (isGrouped) for (const category of DEFAULT_CATEGORIES) groups.set(category, []);
  for (const workspace of workspaces) {
    if (workspace.pinned || workspace.archived) continue;
    const name = isGrouped ? categoryOf(workspace, live, now, currentWorkspaceId) : UNGROUPED_GROUP;
    groups.set(name, [...(groups.get(name) ?? []), workspace]);
  }
  const entries = [...groups].map(([name, members]) => ({ name, workspaces: members }));
  const isShown = (group: WorkspaceGroup) => group.workspaces.length > 0 || (isGrouped && DEFAULT_CATEGORIES.includes(group.name));
  const top = entries.filter((group) => !isGrouped || !BOTTOM_CATEGORIES.includes(group.name)).sort((first, second) => leadRank(first.name) - leadRank(second.name));
  const bottom = entries.filter((group) => isGrouped && BOTTOM_CATEGORIES.includes(group.name));
  // Archived workspaces close the list, under their own group, whatever the grouping.
  const archivedGroup = archived.length ? [{ name: ARCHIVED_GROUP, workspaces: archived }] : [];
  return { top: byGroupOrder(top, groupOrder).filter(isShown), bottom: [...byGroupOrder(bottom, groupOrder).filter(isShown), ...archivedGroup] };
};
