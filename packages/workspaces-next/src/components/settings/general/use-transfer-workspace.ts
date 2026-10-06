import { useQueryClient } from "@tanstack/react-query";
import { profilesQuery } from "@/api/queries";
import { notify } from "@/components/notify/notify";
import { sendJson } from "@/components/sidebar/sidebar-api";
import { PRINCIPAL_PROFILE_ID } from "./general-constants";
import { settingsWorkspacesQuery } from "./general-queries";

interface WorkspaceTransfer {
  workspaceId: string;
  from: string;
  to: string;
  share: boolean;
}

const saveProfileWorkspaces = (profileId: string, workspaceIds: string[]) => sendJson(`/profiles/${profileId}`, "PATCH", { workspaceIds });

// The legacy transferWorkspace: add to the target (Principal already sees everything), then leave the source unless it
// was an Alt+drag share; the profiles are reloaded either way.
export const useTransferWorkspace = () => {
  const queryClient = useQueryClient();
  return async ({ workspaceId, from, to, share }: WorkspaceTransfer) => {
    if (from === to) return;
    const list = queryClient.getQueryData(profilesQuery.queryKey)?.profiles ?? [];
    const source = list.find((profile) => profile.id === from);
    const target = list.find((profile) => profile.id === to);
    const workspace = queryClient.getQueryData(settingsWorkspacesQuery.queryKey)?.find((candidate) => candidate.id === workspaceId);
    if (!target || !workspace) return;
    try {
      if (to !== PRINCIPAL_PROFILE_ID) {
        if (target.workspaceIds?.includes(workspaceId)) return notify({ kind: "info", title: `${workspace.name} ya está en ${target.name}` });
        await saveProfileWorkspaces(to, [...(target.workspaceIds ?? []), workspaceId]);
      }
      const leaves = from !== PRINCIPAL_PROFILE_ID && (to === PRINCIPAL_PROFILE_ID || !share);
      if (leaves) await saveProfileWorkspaces(from, (source?.workspaceIds ?? []).filter((id) => id !== workspaceId));
      notify({ kind: "info", title: to === PRINCIPAL_PROFILE_ID ? `${workspace.name} salió de ${source?.name ?? ""}` : `${workspace.name} ${leaves || from === PRINCIPAL_PROFILE_ID ? "ahora está en" : "también está en"} ${target.name}` });
    } catch (error) {
      notify({ kind: "error", title: "No pude pasar el workspace", body: error instanceof Error ? error.message : "" });
    }
    await queryClient.invalidateQueries({ queryKey: profilesQuery.queryKey });
  };
};
