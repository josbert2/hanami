import type { Workspace } from "@/api/types";

// The accessories a workspace's Mochi wears, as a list (old saves may hold one id).
export const mochiOutfitsOf = (workspace: Pick<Workspace, "mochiOutfit"> | null | undefined): string[] => {
  const value = workspace?.mochiOutfit;
  if (Array.isArray(value)) return value.filter((id) => typeof id === "string" && id);
  return typeof value === "string" && value ? [value] : [];
};

// The same list as one string ("crown,scarf"), what the Mochi canvases receive and compare.
export const mochiOutfitFor = (workspace: Pick<Workspace, "mochiOutfit"> | null | undefined) => mochiOutfitsOf(workspace).join(",");
