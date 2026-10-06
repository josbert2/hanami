import type { Workspace } from "@/api/types";
import { WORKSPACE_MOCHI_TINT } from "@/constants";
import { mixWithWhite } from "./mix-with-white";

// A workspace's Mochi: "classic" (white), "workspace" (a soft tint of its color) or a hex of its own.
export const mochiColorFor = (workspace: Workspace) => {
  const choice = workspace.mochiColor ?? "classic";
  if (choice === "classic") return "";
  if (choice === "workspace") return mixWithWhite(workspace.color, WORKSPACE_MOCHI_TINT);
  return choice;
};
