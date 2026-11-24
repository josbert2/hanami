import type { Workspace } from "@/api/types";
import { ARCHIVED_GROUP, BOTTOM_CATEGORIES, DEFAULT_CATEGORIES, PINNED_GROUP, UNGROUPED_GROUP } from "@/constants";
import { categoryOf, type LiveRuns } from "./workspace-status";

export interface WorkspaceGroup {
  name: string;
  workspaces: Workspace[];
}

// Fijados first, then the categories you pinned on top (in your order), then the rest in your order.
const byGroupOrder = (groups: WorkspaceGroup[], groupOrder: string[], onTop: string[] = []) =>
  groups
    .map((group, index) => {
      const own = groupOrder.includes(group.name) ? groupOrder.indexOf(group.name) : 1000 + index;
      return { group, rank: group.name === PINNED_GROUP ? -1e6 : onTop.includes(group.name) ? -1e5 + own : own };
    })
    .sort((first, second) => first.rank - second.rank)
    .map(({ group }) => group);

const leadRank = (name: string, onTop: string[]) => (name === PINNED_GROUP ? -3 : onTop.includes(name) ? -2 : name === "En curso" ? -1 : 0);

// Pinned workspaces first, then "En curso" and your own groups; "En pausa" and "Terminados" close the list. The
// default categories and the ones you created always show, even empty; other empty groups don't.
export const groupWorkspaces = ({ workspaces, isGrouped, groupOrder, customCategories = [], onTop = [], live, now, currentWorkspaceId }: { workspaces: Workspace[]; isGrouped: boolean; groupOrder: string[]; customCategories?: string[]; onTop?: string[]; live: LiveRuns; now: number; currentWorkspaceId: string | null }) => {
  const groups = new Map<string, Workspace[]>();
  const archived = workspaces.filter((workspace) => workspace.archived);
  const pinned = workspaces.filter((workspace) => workspace.pinned && !workspace.archived);
  if (pinned.length) groups.set(PINNED_GROUP, pinned);
  if (isGrouped) for (const category of [...DEFAULT_CATEGORIES, ...customCategories]) groups.set(category, []);
  for (const workspace of workspaces) {
    if (workspace.pinned || workspace.archived) continue;
    const name = isGrouped ? categoryOf(workspace, live, now, currentWorkspaceId) : UNGROUPED_GROUP;
    groups.set(name, [...(groups.get(name) ?? []), workspace]);
  }
  const entries = [...groups].map(([name, members]) => ({ name, workspaces: members }));
  const isShown = (group: WorkspaceGroup) => group.workspaces.length > 0 || (isGrouped && (DEFAULT_CATEGORIES.includes(group.name) || customCategories.includes(group.name)));
  const top = entries.filter((group) => !isGrouped || !BOTTOM_CATEGORIES.includes(group.name)).sort((first, second) => leadRank(first.name, onTop) - leadRank(second.name, onTop));
  const bottom = entries.filter((group) => isGrouped && BOTTOM_CATEGORIES.includes(group.name));
  // Archived workspaces close the list, under their own group, whatever the grouping.
  const archivedGroup = archived.length ? [{ name: ARCHIVED_GROUP, workspaces: archived }] : [];
  return { top: byGroupOrder(top, groupOrder, onTop).filter(isShown), bottom: [...byGroupOrder(bottom, groupOrder).filter(isShown), ...archivedGroup] };
};
