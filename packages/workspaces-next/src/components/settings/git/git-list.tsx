import { useQuery } from "@tanstack/react-query";
import { settingsWorkspacesQuery } from "../general/general-queries";

// Ajustes → Control de versiones: each workspace's branch and whether it has uncommitted files.
export const GitList = () => {
  const workspaces = useQuery({ ...settingsWorkspacesQuery, refetchOnMount: "always" });
  const list = workspaces.data;

  return (
    <div className="settings-card" id="settings-git">
      {!list ? null : list.length ? (
        list.map((workspace) => (
          <div className="settings-row" key={workspace.id}>
            <div>
              <div className="settings-label">{workspace.name}</div>
              <div className="settings-hint">
                <code>{workspace.displayPath ?? workspace.path}</code>
              </div>
            </div>
            <span className="settings-git">
              {workspace.git ? (
                <>
                  <code>{`⎇ ${workspace.git.branch ?? ""}`}</code>{" "}
                  {workspace.git.dirtyFiles ? <span className="settings-tag is-warn">{`${workspace.git.dirtyFiles} sin commit`}</span> : <span className="settings-tag">limpio</span>}
                </>
              ) : (
                <span className="settings-hint">sin git</span>
              )}
            </span>
          </div>
        ))
      ) : (
        <div className="settings-row">
          <div className="settings-hint">Todavía no hay workspaces.</div>
        </div>
      )}
    </div>
  );
};
