import type { Profile } from "@/api/types";

// The workspaces a profile shows: its own list, or, for Principal (no list), every workspace no other profile claims,
// so a project kept in its own profile doesn't show up (with its chats) in Principal too.
export const profileWorkspaces = <W extends { id: string }>(profile: Profile | undefined, profiles: Array<Profile>, workspaces: Array<W>): Array<W> => {
  if (!profile) return workspaces;
  if (Array.isArray(profile.workspaceIds)) return workspaces.filter((workspace) => profile.workspaceIds?.includes(workspace.id));
  const claimed = new Set(profiles.flatMap((other) => (other.id !== profile.id && Array.isArray(other.workspaceIds) ? other.workspaceIds : [])));
  return workspaces.filter((workspace) => !claimed.has(workspace.id));
};
