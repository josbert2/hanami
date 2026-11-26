import { useQuery } from "@tanstack/react-query";
import { memo } from "react";
import type { Workspace } from "@/api/types";
import { useSidebarActionsStore } from "./sidebar-actions-store";
import { worktreeStatusQuery } from "./worktree-api";
import "@/styles/worktrees.css";
import type { WorkspaceRunState } from "./workspace-status";

const STATE_LABEL: Record<string, string> = { working: "Trabajando", approval: "Esperando tu permiso", finished: "Listo", error: "Se detuvo con un error" };

// Un worktree colgado de su proyecto: punto de estado del agente, la rama, +/− contra su base y commits adelante.
export const WorktreeRow = memo(({ workspace, runState, isCurrent, onOpen }: { workspace: Workspace; runState: WorkspaceRunState; isCurrent: boolean; onOpen: (workspaceId: string) => void }) => {
  const status = useQuery(worktreeStatusQuery(workspace.id)).data;
  const openWorkspaceMenu = useSidebarActionsStore((store) => store.openWorkspaceMenu);
  const branch = workspace.worktree?.branch ?? workspace.name;
  const hasChanges = Boolean(status && (status.added || status.removed || status.ahead));
  const state = runState && STATE_LABEL[runState] ? runState : null;
  const title = [branch, state && STATE_LABEL[state], status && `desde ${status.base}`, status?.ahead ? `${status.ahead} ${status.ahead === 1 ? "commit" : "commits"} adelante` : null, status?.dirty ? "con cambios sin commitear" : null].filter(Boolean).join(" · ");
  return (
    <button
      type="button"
      className="wt-row"
      data-workspace={workspace.id}
      aria-current={isCurrent}
      title={title}
      onClick={() => onOpen(workspace.id)}
      onContextMenu={(event) => {
        event.preventDefault();
        openWorkspaceMenu({ workspaceId: workspace.id, x: event.clientX, y: event.clientY });
      }}
    >
      <span className="wt-dot" data-state={state ?? undefined} aria-hidden="true" />
      <span className="wt-branch">{branch}</span>
      {hasChanges && status ? (
        <span className="wt-diff">
          <span className="wt-add">+{status.added}</span> <span className="wt-del">−{status.removed}</span>
          {status.ahead ? <span className="wt-ahead"> · {status.ahead}</span> : null}
        </span>
      ) : status ? (
        <span className="wt-diff wt-ahead">sin cambios</span>
      ) : null}
    </button>
  );
});
