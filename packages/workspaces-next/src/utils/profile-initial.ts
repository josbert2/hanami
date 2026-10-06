import type { Profile } from "@/api/types";

export const profileInitial = (profile: Profile | undefined) => (profile?.name ?? "?").trim()[0]?.toUpperCase() ?? "?";
