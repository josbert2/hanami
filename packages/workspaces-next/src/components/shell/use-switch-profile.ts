import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/api/client";
import { profilesQuery, workspacesQuery } from "@/api/queries";
import type { ProfilesResponse } from "@/api/types";
import { notify } from "@/components/notify/notify";
import { profileWorkspaces } from "@/utils/profile-workspaces";
import { applyActiveProfile } from "@/live/profile-scope";
import { playProfileTransition } from "@/components/profile-transition/play-profile-transition";

export const useSwitchProfile = () => {
  const queryClient = useQueryClient();
  const profiles = useQuery(profilesQuery);
  const workspaces = useQuery(workspacesQuery);

  const switchProfile = useMutation({
    mutationFn: (id: string) => apiRequest<ProfilesResponse>("/profiles/active", { method: "POST", body: { id } }),
    onSuccess: (data) => {
      queryClient.setQueryData(profilesQuery.queryKey, data);
      const profile = data.profiles.find((candidate) => candidate.id === data.activeId);
      if (!profile) return;
      notify({ kind: "info", title: `Perfil: ${profile.name}`, body: profile.signedIn ? `Las corridas nuevas usan ${profile.signedIn.email}.` : profile.account === "own" ? "Este perfil todavía no inició sesión en Claude." : "Usa la cuenta de Claude Code." });
      const shown = profileWorkspaces(profile, data.profiles, workspaces.data ?? []);
      const first = shown[0];
      // Each profile has its own look and memory: reload so it opens with them (its first workspace the first time).
      const detail = profile.description || `${shown.length} workspace${shown.length === 1 ? "" : "s"}`;
      playProfileTransition({ name: profile.name, color: profile.color, detail }, () => applyActiveProfile(profile.id, first?.id));
    },
    onError: (error) => notify({ kind: "error", title: "No pude cambiar de perfil", body: error.message }),
  });

  return (id: string) => {
    if (id !== profiles.data?.activeId) switchProfile.mutate(id);
  };
};
