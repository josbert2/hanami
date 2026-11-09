import { useQueries, useQuery } from "@tanstack/react-query";
import { sessionsQuery } from "@/api/queries";
import { useSaveWorkspaceField } from "@/components/sidebar/use-save-workspace-field";
import { relativeTime } from "@/utils/relative-time";
import { settingsWorkspacesQuery } from "../general/general-queries";

const ArchiveEmpty = () => (
  <div className="settings-empty">
    <strong>
      <svg viewBox="0 0 24 24" width="15" height="15">
        <rect x="3" y="4" width="18" height="4" rx="1"></rect>
        <path d="M5 8v11a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8M10 12h4"></path>
      </svg>
      No hay sesiones archivadas
    </strong>
    <span>Las que marques como lista aparecen aquí.</span>
  </div>
);

// Ajustes → Archivo: the archived workspaces (by hand, or alone after hours without activity), each with «Sacar».
export const ArchivedWorkspaces = () => {
  const workspaces = useQuery({ ...settingsWorkspacesQuery, refetchOnMount: "always" });
  const saveField = useSaveWorkspaceField();
  const archived = (workspaces.data ?? []).filter((workspace) => workspace.archived).sort((first, second) => (second.lastActivity ?? 0) - (first.lastActivity ?? 0));

  return (
    <div className="settings-card" id="settings-archived-workspaces">
      {archived.length ? (
        archived.map((workspace) => (
          <div className="settings-row" key={workspace.id}>
            <div>
              <div className="settings-label">{workspace.name}</div>
              <div className="settings-hint">
                {workspace.autoArchived ? "Sin actividad" : "Archivado a mano"}
                {workspace.lastActivity ? ` · usado ${relativeTime(workspace.lastActivity)}` : ""}
              </div>
            </div>
            <button type="button" className="settings-button" data-unarchive-workspace={workspace.id} onClick={() => saveField.mutate({ workspaceId: workspace.id, changes: { archived: false } })}>
              Sacar de Archivados
            </button>
          </div>
        ))
      ) : (
        <div className="settings-row">
          <div className="settings-hint">{workspaces.data ? "No hay workspaces archivados." : ""}</div>
        </div>
      )}
    </div>
  );
};

// Ajustes → Sesiones archivadas: every archived session of every workspace, each with «Reabrir».
export const ArchivedSessions = () => {
  const workspaces = useQuery({ ...settingsWorkspacesQuery, refetchOnMount: "always" });
  const saveField = useSaveWorkspaceField();
  const withArchived = (workspaces.data ?? []).filter((workspace) => (workspace.archivedSessions ?? []).length);
  const sessionLists = useQueries({ queries: withArchived.map((workspace) => ({ ...sessionsQuery(workspace.id), refetchOnMount: "always" })) });

  if (!workspaces.data) return <div className="settings-card" id="settings-archive"></div>;
  if (!withArchived.length) {
    return (
      <div className="settings-card" id="settings-archive">
        <ArchiveEmpty />
      </div>
    );
  }
  if (sessionLists.some((list) => list.isPending)) return <div className="settings-card" id="settings-archive"></div>;

  const rows = withArchived.flatMap((workspace, index) => {
    const archived = workspace.archivedSessions ?? [];
    return (sessionLists[index]?.data ?? [])
      .filter((session) => archived.includes(session.sessionId))
      .map((session) => (
        <div className="settings-row" key={`${workspace.id}:${session.sessionId}`}>
          <div>
            <div className="settings-label">{session.title}</div>
            <div className="settings-hint">
              {workspace.name} · {relativeTime(session.lastModified)}
            </div>
          </div>
          <button
            type="button"
            className="settings-button"
            data-unarchive={`${workspace.id}:${session.sessionId}`}
            onClick={() => saveField.mutate({ workspaceId: workspace.id, changes: { archivedSessions: archived.filter((id) => id !== session.sessionId) } })}
          >
            Reabrir
          </button>
        </div>
      ));
  });

  return (
    <div className="settings-card" id="settings-archive">
      {rows.length ? (
        rows
      ) : (
        <div className="settings-row">
          <div className="settings-hint">No hay sesiones archivadas.</div>
        </div>
      )}
    </div>
  );
};
