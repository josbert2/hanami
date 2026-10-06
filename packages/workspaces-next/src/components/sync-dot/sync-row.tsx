import { SYNC_SKELETON_WIDTHS_PX } from "./sync-dot-constants";
import type { SyncRepo } from "./sync-dot-types";
import { SyncIcon } from "./sync-icons";
import { isRepoWaiting } from "./utils/sync-repos";

export type SyncAction = "pull" | "commit" | "push";

const SyncCell = ({ count, tone }: { count: number; tone: string }) => (count ? <span className={`sync-cell is-${tone}`}>{count}</span> : <span className="sync-cell is-zero">—</span>);

const SyncSkeleton = ({ widthPx }: { widthPx: number }) => (
  <span className="sync-cell">
    <span className="sync-skel" style={{ width: `${widthPx}px` }} />
  </span>
);

interface SyncRowProps {
  repo: SyncRepo;
  busyLabel: string | undefined;
  onOpen: (workspaceId: string) => void;
  onAction: (repo: SyncRepo, action: SyncAction) => void;
}

export const SyncRow = ({ repo, busyLabel, onOpen, onAction }: SyncRowProps) => {
  const { workspace, pending, remote } = repo;
  const isChecking = !remote;
  const workspaceId = workspace.id;
  const actions = [
    pending.behind ? (
      <button key="pull" type="button" className="sync-btn is-primary" data-sync-action="pull" data-workspace={workspaceId} onClick={() => onAction(repo, "pull")}>
        <SyncIcon name="down" />
        Bajar <span className="sync-btn-count">{pending.behind}</span>
      </button>
    ) : null,
    pending.dirty ? (
      <button key="commit" type="button" className={`sync-btn${pending.behind ? "" : " is-primary"}`} data-sync-action="commit" data-workspace={workspaceId} onClick={() => onAction(repo, "commit")}>
        <SyncIcon name="doc" />
        Commit…
      </button>
    ) : null,
    pending.ahead || pending.noUpstream ? (
      <button key="push" type="button" className={`sync-btn${pending.behind || pending.dirty ? "" : " is-primary"}`} data-sync-action="push" data-workspace={workspaceId} onClick={() => onAction(repo, "push")}>
        <SyncIcon name="down" extra="is-up" />
        Subir{pending.ahead ? <> <span className="sync-btn-count">{pending.ahead}</span></> : null}
      </button>
    ) : null,
  ].filter(Boolean);
  return (
    <div className={`sync-row${isRepoWaiting(repo) ? "" : " is-calm"}`}>
      <button type="button" className="sync-repo" data-sync-open={workspaceId} title={`Abrir ${workspace.name}`} onClick={() => onOpen(workspaceId)}>
        <span className="workspace-badge" style={{ background: `color-mix(in srgb, ${workspace.color} 22%, var(--raised-2, var(--tab-on)))`, color: workspace.color }}>
          {workspace.name[0]?.toUpperCase() ?? "?"}
        </span>
        <span className="sync-repo-text">
          <b>{workspace.name}</b>
          <small>
            <SyncIcon name="git" />
            <span>{repo.branch}</span>
          </small>
        </span>
      </button>
      <SyncCell count={pending.dirty} tone="local" />
      {isChecking ? (
        SYNC_SKELETON_WIDTHS_PX.map((widthPx) => <SyncSkeleton key={widthPx} widthPx={widthPx} />)
      ) : (
        <>
          <SyncCell count={pending.behind} tone="remote" />
          <SyncCell count={pending.ahead} tone="push" />
        </>
      )}
      {busyLabel ? (
        <div className="sync-row-actions is-busy">
          <SyncIcon name="refresh" extra="is-spinning" />
          {busyLabel}
        </div>
      ) : actions.length && !isChecking ? (
        <div className="sync-row-actions">{actions}</div>
      ) : null}
    </div>
  );
};
