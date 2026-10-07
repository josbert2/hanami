import type { Permission, Run, Workspace } from "@/api/types";
import { mochiColorFor } from "@/utils/mochi-color-for";
import { mochiOutfitFor } from "@/utils/mochi-outfit-for";
import { runAttention } from "@/utils/run-attention";
import { MAX_ISLAND_DOTS, MAX_PANEL_OTHERS } from "../island-constants";
import { STATE_LABELS } from "../island-labels";
import { islandMochiState } from "./island-mochi-state";
import { shortFileNames } from "./short-file-names";
import { stateColor } from "./state-color";

export interface FeaturedRun {
  runId: string;
  workspaceId: string;
  sessionId: string | null;
  state: string;
  title?: string;
  activity?: string;
}

export interface IslandDot {
  key: string;
  color: string | undefined;
  title: string;
}

export interface IslandOther {
  runId: string;
  color: string | undefined;
  name: string;
  activity: string;
}

export interface IslandModel {
  featured: FeaturedRun;
  isFeaturedLive: boolean;
  state: string;
  attention: string;
  isSub: boolean;
  tip: string | undefined;
  title: string;
  activity: string;
  mochi: string;
  mochiColor: string;
  mochiEmote: string;
  mochiOutfit: string;
  dots: IslandDot[];
  panelWorkspace: string;
  panelWhat: string;
  panelActivity: string;
  panelColor: string | undefined;
  others: IslandOther[];
  liveRunIds: string[];
  liveStarts: Record<string, number>;
}

export interface IslandInputs {
  mochiStateFor?: (runState: string, run: FeaturedRun, attention: string | null | undefined) => string;
  runs: Record<string, Run>;
  finishedRuns: Record<string, Run>;
  permissions: Record<string, Permission>;
  workspaces: Workspace[];
  currentWorkspaceId: string | null;
  water: { message: string } | null;
  music: { isActive: boolean; isPlaying: boolean; label: string };
  isShowingOthers: boolean;
}

const SUBAGENT_ACTIVITY = /^(?:preparando: )?delegando/i;

// What the legacy renderIsland decides, as data: which run the island features (a waiting permission or question
// first, then a live run, then the last one that ended, else the open workspace at rest) and every text it shows.
export const buildIslandModel = ({ mochiStateFor, runs, finishedRuns, permissions, workspaces, currentWorkspaceId, water, music, isShowingOthers }: IslandInputs): IslandModel | null => {
  // Runs of a workspace you already removed don't belong in the island.
  const live: FeaturedRun[] = Object.values(runs).filter((run) => workspaces.some((workspace) => workspace.id === run.workspaceId));
  const recent: FeaturedRun[] = Object.values(finishedRuns);
  const liveStarts = Object.fromEntries(Object.values(runs).map((run) => [run.runId, run.startedAt ?? 0]));
  const attentionOf = (run: FeaturedRun) => {
    const liveRun = runs[run.runId];
    return liveRun ? runAttention(liveRun, permissions) : null;
  };
  const waiting = live.find((run) => Boolean(attentionOf(run)));
  const waitingAttention = waiting ? attentionOf(waiting) : null;
  const waitingRun = waiting && waiting.state !== "approval" ? { ...waiting, state: "approval", activity: waitingAttention === "question" ? "Te hizo una pregunta" : "Necesita tu permiso" } : waiting;
  let featured: FeaturedRun | undefined = waitingRun ?? live[0] ?? recent[recent.length - 1];
  const currentWorkspace = workspaces.find((workspace) => workspace.id === currentWorkspaceId);
  const base = { liveRunIds: live.map((run) => run.runId), liveStarts, isFeaturedLive: false, isSub: false, mochiColor: "", mochiEmote: "", mochiOutfit: "", dots: [], others: [], panelWorkspace: "", panelWhat: "", panelActivity: "", panelColor: undefined };

  // Time to drink: the island turns water-blue with "Listo" / "10 min" (a waiting permission still goes first).
  if (water && featured?.state !== "approval") {
    const message = water.message;
    return { ...base, featured: featured ?? { runId: "", workspaceId: currentWorkspace?.id ?? "", sessionId: null, state: "rest" }, state: "water", attention: "", tip: `¡Hora de tomar agua! · ${message}`, title: "¡Hora de tomar agua!", activity: message, mochi: "question" };
  }
  // Always there: with nothing going on it rests on the open workspace, Mochi asleep.
  if (!featured) {
    if (!currentWorkspace) return null;
    featured = { runId: "", workspaceId: currentWorkspace.id, sessionId: null, state: "rest", title: "", activity: "Escribe abajo y despierta" };
  }
  if (music.isActive && featured.state === "rest") featured = { ...featured, state: "music" };
  const workspace = workspaces.find((candidate) => candidate.id === featured.workspaceId);
  const attention = waiting && featured === waitingRun ? waitingAttention : null;
  const mochiColor = workspace ? mochiColorFor(workspace) : "";
  const mochiEmote = workspace?.mochiEmote ?? "";
  const mochiOutfit = mochiOutfitFor(workspace);
  const isSub = featured.state === "working" && SUBAGENT_ACTIVITY.test(featured.activity ?? "");
  const shared = { ...base, featured, attention: attention ?? "", isSub, mochiColor, mochiEmote, mochiOutfit, state: featured.state };
  if (featured.state === "music") {
    return { ...shared, tip: undefined, title: music.label, activity: music.isPlaying ? "Sonando" : "En pausa", mochi: music.isPlaying ? "idle" : "sleeping" };
  }
  const label = STATE_LABELS[featured.state] ?? featured.state;
  const activity = shortFileNames(featured.activity ?? "");
  const featuredRun = featured;
  return {
    ...shared,
    isFeaturedLive: live.includes(featuredRun),
    tip: featured.state === "rest" ? `${workspace?.name ?? ""} · en calma` : undefined,
    title: `${workspace?.name ?? "Workspace"} · ${label}`,
    activity,
    mochi: mochiStateFor ? mochiStateFor(featured.state, featured, attention) : islandMochiState(featured.state, attention),
    dots: [...live, ...recent]
      .filter((run) => run !== featuredRun)
      .slice(0, MAX_ISLAND_DOTS)
      .map((run) => ({ key: run.runId, color: stateColor(run.state), title: String(run.title) })),
    panelWorkspace: workspace?.name ?? "Workspace",
    panelWhat: featured.state === "rest" ? "Nada en marcha ahora" : `${label.toLowerCase()} en “${featured.title ?? ""}”`,
    panelActivity: featured.activity ? `› ${activity}` : "",
    panelColor: stateColor(featured.state),
    others: live
      .filter((run) => run !== featuredRun && (isShowingOthers || run.workspaceId === currentWorkspaceId))
      .slice(0, MAX_PANEL_OTHERS)
      .map((run) => ({ runId: run.runId, color: stateColor(run.state), name: workspaces.find((candidate) => candidate.id === run.workspaceId)?.name ?? "", activity: run.activity ?? "" })),
  };
};
