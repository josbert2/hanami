import { stopRun } from "@/api/stop-run";
import { useAppearanceStore } from "@/components/settings/appearance/appearance-store";
import { useMochiStateFor } from "@/components/settings/states/state-mochis";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useLayoutEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { useShallow } from "zustand/react/shallow";
import { workspacesQuery } from "@/api/queries";
import type { Workspace } from "@/api/types";
import { useComposerStore } from "@/components/composer/composer-store";
import { useOpenRunSession } from "@/components/notify/use-open-run-session";
import { appearanceText } from "@/components/notify/utils/read-appearance";
import { useCurrentSessionId, useCurrentWorkspaceId } from "@/hooks/use-current-workspace";
import { useProfileOwnership } from "@/hooks/use-profile-ownership";
import { useRunsStore } from "@/live/runs-store";
import { DEFAULT_PANEL_GLOW, ISLAND_MOCHI_PX, ISLAND_MOCHI_RESOLUTION_PX, WAKE_MS } from "./island-constants";
import { IslandCanvas } from "./island-canvas";
import { registerIslandCollapse } from "./island-expansion";
import { type MusicCommand, useIslandExtrasStore } from "./island-extras-store";
import { IslandGlobe } from "./island-globe";
import { createIslandMotion, type IslandMotion } from "./island-motion";
import { IslandPanel } from "./island-panel";
import { MochiCompanion } from "./mochi-companion";
import { useIslandDock } from "./use-island-dock";
import { buildIslandModel } from "./utils/build-island-model";

const NO_WORKSPACES: Workspace[] = [];
const ISLAND_MOCHI_STYLE = { width: ISLAND_MOCHI_PX, height: ISLAND_MOCHI_PX, margin: "-6px -2px -6px 0" };
const WAKE_KEYFRAMES: Keyframe[] = [
  { transform: "translateY(0) scale(1)" },
  { transform: "translateY(-5px) scale(1.07)", offset: 0.35 },
  { transform: "translateY(1px) scale(0.98)", offset: 0.7 },
  { transform: "translateY(0) scale(1)" },
];
const MUSIC_COMMANDS: MusicCommand[] = ["prev", "toggle", "next"];
// The island states that are about a session (not the water or music reminders).
const SESSION_STATES = new Set(["working", "approval", "finished", "error", "stopped"]);
const WAKE_EASING = "cubic-bezier(0.22, 1, 0.36, 1)";
// The runs already going when the page opens don't make the island jump.
const PAGE_OPENED_AT = Date.now();
const seenRunIds = new Set<string>();
const celebratedRunIds = new Set<string>();

const PlayIcon = () => (
  <svg viewBox="0 0 24 24">
    <path d="M8 5v14l11-7z" className="fill"></path>
  </svg>
);
const PauseIcon = () => (
  <svg viewBox="0 0 24 24">
    <path d="M8 5h3v14H8zM13 5h3v14h-3z" className="fill"></path>
  </svg>
);

// The island in the thread header (or, with Ajustes → Isla → Esquina, a bubble above the composer): what Claude is
// doing right now, a waiting permission or question first, the last run that ended, or Mochi asleep at rest.
// Click it to open the panel. Pass it as ThreadMain's `island`.
export const Island = () => {
  const currentWorkspaceId = useCurrentWorkspaceId();
  const currentSessionId = useCurrentSessionId();
  const ownership = useProfileOwnership();
  const workspaces = useQuery(workspacesQuery).data ?? NO_WORKSPACES;
  const { runs, finishedRuns, permissions } = useRunsStore(useShallow((state) => ({ runs: state.runs, finishedRuns: state.finishedRuns, permissions: state.permissions })));
  const { water, music } = useIslandExtrasStore(useShallow((state) => ({ water: state.water, music: state.music })));
  const openRunSession = useOpenRunSession();
  const dock = useIslandDock();
  const isCorner = appearanceText("islandPlace", "header") === "corner";
  const islandRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const motionRef = useRef<IslandMotion | null>(null);

  const mochiStateFor = useMochiStateFor();
  useAppearanceStore((state) => `${state.values.islandPlace ?? ""}|${state.values.islandOthers ?? ""}`);
  const model = buildIslandModel({ mochiStateFor, runs, finishedRuns, permissions, workspaces, currentWorkspaceId, water, music, isShowingOthers: appearanceText("islandOthers", "on") !== "off" });
  const islandHost = isCorner ? dock : null;
  // The globe speaks for the sessions you aren't looking at: for the open one, the thread's own card already says it.
  const featuredWorkspaceId = model?.featured.workspaceId ?? "";
  const otherProfileName = model && featuredWorkspaceId && ownership.isReady && !ownership.isOwnWorkspace(featuredWorkspaceId) ? ownership.ownerOf(featuredWorkspaceId)?.name : undefined;
  // A new chat keeps its URL without a session while it runs, though the run already has one: the run the composer
  // is showing counts as the open session too.
  const viewedRunId = useComposerStore((state) => state.runIdByWorkspace[currentWorkspaceId ?? ""] ?? null);
  const isAboutOpenSession = Boolean(
    model && SESSION_STATES.has(model.state) && model.featured.workspaceId === currentWorkspaceId && ((model.featured.sessionId ?? null) === currentSessionId || (!currentSessionId && model.featured.runId === viewedRunId)),
  );

  useLayoutEffect(() => {
    const island = islandRef.current;
    const inner = innerRef.current;
    const panel = panelRef.current;
    if (!island || !inner || !panel) return;
    const motion = createIslandMotion(island, inner, panel);
    motionRef.current = motion;
    registerIslandCollapse(() => motion.setExpanded(false));
    return () => {
      motion.destroy();
      registerIslandCollapse(null);
      motionRef.current = null;
    };
  }, [islandHost]);

  // Every render re-fits the island to what it now says, as the legacy's renderIsland ends with show().
  useLayoutEffect(() => {
    const island = islandRef.current;
    const inner = innerRef.current;
    const motion = motionRef.current;
    if (!island || !inner || !motion) return;
    island.classList.toggle("is-water", model?.state === "water");
    if (!model) return motion.hide();
    if (model.panelColor || model.state !== "water") island.style.setProperty("--panel-glow", model.panelColor ?? DEFAULT_PANEL_GLOW);
    const freshRunId = model.liveRunIds.find((runId) => !seenRunIds.has(runId) && (model.liveStarts[runId] ?? 0) > PAGE_OPENED_AT);
    for (const runId of model.liveRunIds) seenRunIds.add(runId);
    motion.show();
    if (model.state === "water" || model.state === "music") return;
    // A run that just started makes the island jump (you sent something and Mochi woke up).
    if (freshRunId && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      inner.animate(WAKE_KEYFRAMES, { duration: WAKE_MS, easing: WAKE_EASING });
      island.classList.remove("is-waking");
      void island.offsetWidth;
      island.classList.add("is-waking");
    }
    if (model.state === "finished" && !celebratedRunIds.has(model.featured.runId)) {
      celebratedRunIds.add(model.featured.runId);
      motion.celebrate();
    }
  });

  useEffect(() => {
    const onPointerDown = (event: PointerEvent) => {
      const motion = motionRef.current;
      if (motion?.isExpanded() && event.target instanceof Node && !islandRef.current?.contains(event.target)) motion.setExpanded(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && motionRef.current?.isExpanded()) motionRef.current.setExpanded(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  const toggleExpanded = () => {
    const motion = motionRef.current;
    motion?.setExpanded(!motion.isExpanded());
  };
  const stopFeatured = () => {
    if (model?.featured.runId) void stopRun(model.featured.runId);
  };
  const openOther = (runId: string) => {
    const run = useRunsStore.getState().runs[runId];
    if (run) void openRunSession(run);
  };
  const onWater = (choice: "drank" | "snooze" | "mute") => useIslandExtrasStore.getState().onWater(choice);
  const onMusic = (command: MusicCommand) => useIslandExtrasStore.getState().onMusic(command);

  const island = (
    <div className="island" id="island" hidden ref={islandRef} data-state={model?.state} data-attention={model?.attention} data-sub={model ? String(model.isSub) : undefined} data-tip={model?.tip} onClick={toggleExpanded}>
      {islandHost && model ? <MochiCompanion state={model.state} activity={model.activity} /> : null}
      <div className="island-inner" id="island-inner" ref={innerRef}>
        <IslandCanvas id="island-mochi" state={model?.mochi ?? "idle"} color={model?.mochiColor ?? ""} emote={model?.mochiEmote ?? ""} outfit={model?.mochiOutfit ?? ""} stage="island" resolutionPx={ISLAND_MOCHI_RESOLUTION_PX} style={ISLAND_MOCHI_STYLE} />
        <div className="island-text">
          <span className="island-title" id="island-title">
            {model?.title}
          </span>
          <span className="island-activity" id="island-activity">
            {model?.activity}
          </span>
        </div>
        <div className="island-dots" id="island-dots">
          {model?.dots.map((dot) => (
            <span key={dot.key} style={{ background: dot.color }} title={dot.title}></span>
          ))}
        </div>
        <span className="island-music" id="island-music" hidden={!music.isActive}>
          {MUSIC_COMMANDS.map((command) => (
            <button
              type="button"
              key={command}
              data-island-music={command}
              aria-label={command === "prev" ? "Anterior" : command === "next" ? "Siguiente" : "Pausa o seguir"}
              id={command === "toggle" ? "island-music-toggle" : undefined}
              onClick={(event) => {
                event.stopPropagation();
                onMusic(command);
              }}
            >
              {command === "prev" ? (
                <svg viewBox="0 0 24 24">
                  <path d="M18 5v14l-9-7zM7 5v14"></path>
                </svg>
              ) : command === "next" ? (
                <svg viewBox="0 0 24 24">
                  <path d="M6 5v14l9-7zM17 5v14"></path>
                </svg>
              ) : music.isPlaying ? (
                <PauseIcon />
              ) : (
                <PlayIcon />
              )}
            </button>
          ))}
        </span>
        <span className="island-water" id="island-water" hidden={model?.state !== "water"}>
          <button
            type="button"
            className="island-water-ok"
            data-island-water="drank"
            onClick={(event) => {
              event.stopPropagation();
              onWater("drank");
            }}
          >
            Listo
          </button>
          <button
            type="button"
            className="island-water-later"
            data-island-water="snooze"
            onClick={(event) => {
              event.stopPropagation();
              onWater("snooze");
            }}
          >
            10 min
          </button>
        </span>
      </div>
      <IslandPanel panelRef={panelRef} model={model} onOpen={() => model && void openRunSession(model.featured)} onStop={stopFeatured} onOpenOther={openOther} />
    </div>
  );

  return (
    <>
      {dock
        ? createPortal(
            <IslandGlobe
              model={model}
              isShown={isCorner && Boolean(model) && model?.state !== "rest" && !isAboutOpenSession}
              profileName={otherProfileName}
              permissions={permissions}
              onOpenPermission={(permission) => void openRunSession(useRunsStore.getState().runs[permission.runId] ?? permission)}
              onExpand={() => motionRef.current?.setExpanded(true)}
            />,
            dock,
          )
        : null}
      {islandHost ? createPortal(island, islandHost) : island}
    </>
  );
};
