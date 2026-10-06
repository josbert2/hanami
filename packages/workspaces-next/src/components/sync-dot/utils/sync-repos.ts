import type { Workspace } from "@/api/types";
import type { RemoteStatus, SyncDotState, SyncRepo } from "../sync-dot-types";

const dirtyFilesOf = (workspace: Workspace) => {
  const git: object | undefined = workspace.git;
  return git && "dirtyFiles" in git && typeof git.dirtyFiles === "number" ? git.dirtyFiles : 0;
};

export const syncRepoOf = (workspace: Workspace, remote: RemoteStatus | null): SyncRepo => ({
  workspace,
  branch: workspace.git?.branch ?? "",
  remote,
  pending: { dirty: dirtyFilesOf(workspace), ahead: remote?.ahead ?? 0, behind: remote?.behind ?? 0, noUpstream: Boolean(remote && !remote.upstream) },
});

export const isRepoWaiting = ({ pending }: SyncRepo) => Boolean(pending.dirty || pending.ahead || pending.behind);

export const syncDotState = (repos: SyncRepo[]): SyncDotState => (!repos.length ? "none" : repos.some(isRepoWaiting) ? "pending" : "synced");

export const syncDotLabel = (repos: SyncRepo[]) => {
  const waitingCount = repos.filter(isRepoWaiting).length;
  if (!repos.length) return "Ningún workspace es un repositorio git";
  if (waitingCount) return `${waitingCount} ${waitingCount === 1 ? "workspace tiene" : "workspaces tienen"} cambios por sincronizar`;
  return "Todos los repositorios están al día";
};
