import { useQuery, useQueryClient } from "@tanstack/react-query";
import { composerConfigQuery } from "@/components/composer/composer-queries";
import { sendJson } from "@/components/sidebar/sidebar-api";
import { useSaveWorkspaceField } from "@/components/sidebar/use-save-workspace-field";
import { settingsWorkspacesQuery } from "./general-queries";
import type { SettingsWorkspace } from "./general-types";
import { SettingsWorkspaceRow } from "./settings-workspace-row";
import { useSettingOptions } from "./use-setting-options";

// Ajustes → General → Tus workspaces: name, group, model/effort/access and color of each one, and «Quitar».
export const SettingsWorkspaces = () => {
  const queryClient = useQueryClient();
  const workspaces = useQuery(settingsWorkspacesQuery);
  const config = useQuery(composerConfigQuery);
  const optionsFor = useSettingOptions(config.data);
  const saveField = useSaveWorkspaceField();

  const removeWorkspace = async (workspace: SettingsWorkspace) => {
    if (!window.confirm(`¿Quitar "${workspace.name}" de Lens? La carpeta y sus sesiones no se borran.`)) return;
    await sendJson(`/workspaces/${workspace.id}`, "DELETE").catch(() => {});
    queryClient.setQueryData(settingsWorkspacesQuery.queryKey, (current) => current?.filter((candidate) => candidate.id !== workspace.id));
  };

  return (
    <div className="settings-card" id="settings-workspaces">
      {workspaces.data?.length === 0 ? (
        <div className="settings-row">
          <div className="settings-hint">Todavía no hay workspaces.</div>
        </div>
      ) : (
        workspaces.data?.map((workspace) => (
          <SettingsWorkspaceRow
            key={workspace.id}
            workspace={workspace}
            optionsFor={optionsFor}
            onSave={(changes) => saveField.mutate({ workspaceId: workspace.id, changes })}
            onRemove={() => void removeWorkspace(workspace)}
          />
        ))
      )}
    </div>
  );
};
