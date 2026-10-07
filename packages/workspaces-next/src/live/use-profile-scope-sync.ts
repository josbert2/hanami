import { useQuery } from "@tanstack/react-query";
import { useEffect } from "react";
import { profilesQuery } from "@/api/queries";
import { applyActiveProfile, currentProfileId } from "./profile-scope";

// The profile can change outside this tab (the legacy UI, another tab): when the server's active profile isn't the
// one this page scoped its preferences to, reload under the right one.
export const useProfileScopeSync = () => {
  const { data } = useQuery(profilesQuery);
  useEffect(() => {
    if (data?.activeId && data.activeId !== currentProfileId()) applyActiveProfile(data.activeId);
  }, [data?.activeId]);
};
