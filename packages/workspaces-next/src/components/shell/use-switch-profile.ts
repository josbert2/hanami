import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/api/client";
import { profilesQuery, workspacesQuery } from "@/api/queries";
import type { ProfilesResponse } from "@/api/types";
import { notify } from "@/components/notify/notify";
import { useOpenWorkspace } from "@/components/sidebar/use-open-workspace";
import { useCurrentWorkspaceId } from "@/hooks/use-current-workspace";

export const useSwitchProfile = () => {
  const queryClient = useQueryClient();
  const profiles = useQuery(profilesQuery);
  const workspaces = useQuery(workspacesQuery);
  const workspaceId = useCurrentWorkspaceId();
  const openWorkspace = useOpenWorkspace();

  const switchProfile = useMutation({
    mutationFn: (id: string) => apiRequest<ProfilesResponse>("/profiles/active", { method: "POST", body: { id } }),
    onSuccess: (data) => {
      queryClient.setQueryData(profilesQuery.queryKey, data);
      const profile = data.profiles.find((candidate) => candidate.id === data.activeId);
      if (!profile) return;
      notify({ kind: "info", title: `Perfil: ${profile.name}`, body: profile.signedIn ? `Las corridas nuevas usan ${profile.signedIn.email}.` : profile.account === "own" ? "Este perfil todavía no inició sesión en Claude." : "Usa la cuenta de Claude Code." });
      // If the open workspace isn't part of this profile, open its first one.
      const shown = (workspaces.data ?? []).filter((workspace) => !profile.workspaceIds || profile.workspaceIds.includes(workspace.id));
      const first = shown[0];
      if (workspaceId && !shown.some((workspace) => workspace.id === workspaceId) && first) void openWorkspace(first.id);
    },
    onError: (error) => notify({ kind: "error", title: "No pude cambiar de perfil", body: error.message }),
  });

  return (id: string) => {
    if (id !== profiles.data?.activeId) switchProfile.mutate(id);
  };
};
