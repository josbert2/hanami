import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { profilesQuery, workspacesQuery } from "@/api/queries";
import type { Profile } from "@/api/types";
import { currentProfileId } from "@/live/profile-scope";
import { profileWorkspaces } from "@/utils/profile-workspaces";

export interface ProfileOwnership {
  // False until profiles and workspaces are loaded: nothing is decided about ownership before that.
  isReady: boolean;
  isOwnWorkspace: (workspaceId: string) => boolean;
  // The profile a workspace belongs to (its own list, or Principal for the unclaimed ones); null if it's unknown.
  ownerOf: (workspaceId: string) => Profile | null;
}

// Which workspaces are this page's profile's (the one its preferences are scoped to), and whose the others are.
export const useProfileOwnership = (): ProfileOwnership => {
  const profiles = useQuery(profilesQuery).data;
  const workspaces = useQuery(workspacesQuery).data;
  return useMemo(() => {
    if (!profiles || !workspaces) return { isReady: false, isOwnWorkspace: () => true, ownerOf: () => null };
    const shownBy = new Map(profiles.profiles.map((profile) => [profile.id, new Set(profileWorkspaces(profile, profiles.profiles, workspaces).map((workspace) => workspace.id))]));
    const own = shownBy.get(currentProfileId()) ?? new Set(workspaces.map((workspace) => workspace.id));
    return {
      isReady: true,
      isOwnWorkspace: (workspaceId) => own.has(workspaceId),
      ownerOf: (workspaceId) => profiles.profiles.find((profile) => shownBy.get(profile.id)?.has(workspaceId)) ?? null,
    };
  }, [profiles, workspaces]);
};
