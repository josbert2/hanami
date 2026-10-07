import { useQuery } from "@tanstack/react-query";
import { useEffect } from "react";
import { profilesQuery } from "@/api/queries";
import { useSwitchProfile } from "./use-switch-profile";

const PROFILE_SHORTCUT_CODE = /^Digit[1-9]$/;
const DIGIT_CODE_PREFIX_LENGTH = "Digit".length;

// Alt+1…9 switches to that profile, in the order of the profile menu.
export const useProfileShortcuts = () => {
  const profiles = useQuery(profilesQuery);
  const switchProfile = useSwitchProfile();

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!event.altKey || event.ctrlKey || event.metaKey || !PROFILE_SHORTCUT_CODE.test(event.code)) return;
      const profile = profiles.data?.profiles[Number(event.code.slice(DIGIT_CODE_PREFIX_LENGTH)) - 1];
      if (!profile) return;
      event.preventDefault();
      switchProfile(profile.id);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [profiles.data, switchProfile]);
};
