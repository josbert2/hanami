import { useQuery } from "@tanstack/react-query";
import { useEffect } from "react";
import { profilesQuery } from "@/api/queries";
import { useProfileTransitionStore } from "@/components/profile-transition/profile-transition-store";
import { applyActiveProfile, currentProfileId } from "./profile-scope";

// The profile can change outside this tab (the legacy UI, another tab): when the server's active profile isn't the
// one this page scoped its preferences to, reload under the right one.
export const useProfileScopeSync = () => {
  const { data } = useQuery(profilesQuery);
  useEffect(() => {
    // A switch from this tab reloads at the end of its transition; reloading here too would cut it in half.
    if (useProfileTransitionStore.getState().run?.phase === "cover") return;
    if (data?.activeId && data.activeId !== currentProfileId()) applyActiveProfile(data.activeId);
  }, [data?.activeId]);
};
