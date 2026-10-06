import type { SyncRepo } from "./sync-dot-types";
import { SyncIcon } from "./sync-icons";
import { type SyncAction, SyncRow } from "./sync-row";
import { repoCountLabel } from "./utils/repo-count-label";
import { isRepoWaiting } from "./utils/sync-repos";

interface SyncPanelBodyProps {
  repos: SyncRepo[];
  busy: Record<string, string>;
  onOpen: (workspaceId: string) => void;
  onAction: (repo: SyncRepo, action: SyncAction) => void;
  onRefresh: () => void;
}

const RefreshButton = ({ onRefresh }: { onRefresh: () => void }) => (
  <button type="button" className="sync-btn is-icon" data-sync-action="refresh" aria-label="Volver a revisar el remoto" title="Volver a revisar el remoto" onClick={onRefresh}>
    <SyncIcon name="refresh" />
  </button>
);

export const SyncPanelBody = ({ repos, busy, onOpen, onAction, onRefresh }: SyncPanelBodyProps) => {
  if (!repos.length) {
    return (
      <>
        <header>
          <strong>Sincronización</strong>
        </header>
        <p className="sync-empty">Ningún workspace de este perfil es un repositorio git.</p>
      </>
    );
  }
  const waiting = repos.filter(isRepoWaiting);
  const checking = repos.filter((repo) => !repo.remote);
  const synced = repos.filter((repo) => repo.remote && !isRepoWaiting(repo));
  const isAllSynced = !waiting.length && !checking.length;
  const listed = isAllSynced ? repos : [...waiting, ...checking.filter((repo) => !isRepoWaiting(repo))];
  const footer = checking.length ? (
    <>
      <span>Revisando {checking.length} en el remoto…</span>
      <span>Las acciones aparecen al terminar</span>
    </>
  ) : isAllSynced ? (
    <>
      <span>Todo commiteado y en línea con el remoto</span>
      <RefreshButton onRefresh={onRefresh} />
    </>
  ) : synced.length ? (
    <>
      <span className="sync-ok">
        <i />
        <span>{synced.length} al día</span>
        <span className="sync-ok-names">{synced.map((repo) => repo.workspace.name).join(" · ")}</span>
      </span>
      <RefreshButton onRefresh={onRefresh} />
    </>
  ) : null;
  return (
    <>
      <header>
        <strong>
          {isAllSynced ? (
            <>
              <SyncIcon name="tick" extra="is-ok" />
              Todo al día
            </>
          ) : (
            "Por sincronizar"
          )}
        </strong>
        {checking.length ? (
          <span className="sync-meta">
            <SyncIcon name="refresh" extra="is-spinning" />
            Revisando el remoto…
          </span>
        ) : (
          <span className="sync-meta">{isAllSynced ? `${repos.length} ${repoCountLabel(repos.length)}` : `${waiting.length} de ${repos.length} ${repoCountLabel(repos.length)}`}</span>
        )}
      </header>
      <div className="sync-grid sync-colhead">
        <span>Repositorio</span>
        <span>Sin commit</span>
        <span>Por bajar</span>
        <span>Por subir</span>
      </div>
      <div className="sync-list">
        {listed.map((repo) => (
          <SyncRow key={repo.workspace.id} repo={repo} busyLabel={busy[repo.workspace.id]} onOpen={onOpen} onAction={onAction} />
        ))}
      </div>
      {footer ? <footer>{footer}</footer> : null}
    </>
  );
};
