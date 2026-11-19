import { useQuery } from "@tanstack/react-query";
import { fileQuery, folderQuery } from "@/components/side-panel/side-panel-queries";
import { BUNKER_CLONE_KEY, BUNKER_MANIFEST, BUNKER_OUTPUT, BUNKER_STEP_OUTPUTS, isBunkerClone, isBunkerPath } from "@/components/views/bunker/bunker-constants";
import { readStoredText } from "@/utils/read-stored-text";

const FINISHED_REFRESH_MS = 10_000;

// Which guided steps you already wrote in a clone's workspace, remembered per workspace in localStorage.
const keyOf = (workspaceId: string) => `${BUNKER_CLONE_KEY}:${workspaceId}`;

export const readUsedSteps = (workspaceId: string): string[] => {
  try {
    const parsed = JSON.parse(readStoredText(keyOf(workspaceId)) || "[]") as unknown;
    return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === "string") : [];
  } catch {
    return [];
  }
};

export const saveUsedSteps = (workspaceId: string, used: string[]) => {
  try {
    localStorage.setItem(keyOf(workspaceId), JSON.stringify(used));
  } catch {
    // Without storage the steps still work, they just forget where you were.
  }
};

// The app a clone folder is for (URL or name), from the bunker.json the server wrote when it made the folder.
export const useBunkerApp = (workspaceId: string, path: string) => {
  const isClone = isBunkerClone(path);
  const manifest = useQuery({ ...fileQuery(workspaceId, BUNKER_MANIFEST), enabled: isClone });
  if (!isClone || !manifest.data?.text) return "";
  try {
    const parsed = JSON.parse(manifest.data.text) as { app?: unknown };
    return typeof parsed.app === "string" ? parsed.app : "";
  } catch {
    return "";
  }
};

// The stages whose output is already in this clone's replica/ (recon.md, architecture.md…): done, whoever ran them.
export const useFinishedSteps = (workspaceId: string, path: string) => {
  // Checked again every few seconds: a stage running in this folder writes its file while you look.
  const folder = useQuery({ ...folderQuery(workspaceId, BUNKER_OUTPUT), enabled: isBunkerPath(path), refetchInterval: FINISHED_REFRESH_MS });
  const names = new Set((folder.data?.entries ?? []).map((entry) => entry.name));
  return Object.keys(BUNKER_STEP_OUTPUTS).filter((id) => names.has(BUNKER_STEP_OUTPUTS[id] ?? ""));
};
