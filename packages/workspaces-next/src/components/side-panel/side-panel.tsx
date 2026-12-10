import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { lazy, useCallback, useEffect } from "react";
import { useShallow } from "zustand/react/shallow";
import { workspacesQuery } from "@/api/queries";
import { OnceOpened } from "@/components/dialogs/once-opened";
import { useCurrentWorkspaceId } from "@/hooks/use-current-workspace";
import { BrowserPreview } from "./browser-preview";
import { DevResizer } from "./dev-resizer";
import { FilesSurface } from "./files-surface";
import { HistorySurface } from "./history-surface";
import { useOcio } from "./ocio/use-ocio";
import { ReferencesSurface } from "./references-surface";
import { terminalsQuery } from "./side-panel-queries";
import { useSidePanelStore } from "./side-panel-store";
import type { PanelWorkspace, Reference, Surface } from "./side-panel-types";
import { SurfaceHead } from "./surface-head";
import { SurfaceMenu } from "./surface-menu";
import { TerminalPanel } from "./terminal-panel";
import { useSidePanelLiveEvents } from "./use-side-panel-live-events";
import { useSidePanelShortcuts } from "./use-side-panel-shortcuts";

export interface SidePanelProps {
  usedReferenceIds?: number[];
  onUseReference?: (reference: Reference) => void;
}

const NO_REFERENCE_IDS: number[] = [];

// Surfaces that load the first time they open (and stay mounted after, like the rest).
const AgentsSurface = lazy(() => import("./agents-surface").then((module) => ({ default: module.AgentsSurface })));
const BotSurface = lazy(() => import("@/components/bots/bot-surface").then((module) => ({ default: module.BotSurface })));
const DeviceSurface = lazy(() => import("./device-surface").then((module) => ({ default: module.DeviceSurface })));
const DiffSurface = lazy(() => import("./diff-surface").then((module) => ({ default: module.DiffSurface })));
const GithubSurface = lazy(() => import("./github-surface").then((module) => ({ default: module.GithubSurface })));
const MockupsSurface = lazy(() => import("./mockups-surface").then((module) => ({ default: module.MockupsSurface })));
const MusicSurface = lazy(() => import("./ocio/music-surface").then((module) => ({ default: module.MusicSurface })));
const VideoSurface = lazy(() => import("./ocio/video-surface").then((module) => ({ default: module.VideoSurface })));
const WaterSurface = lazy(() => import("./ocio/water-surface").then((module) => ({ default: module.WaterSurface })));

const TERMINAL_SURFACES: Surface[] = ["terminal", "browser"];

// The thread's side pane (legacy "dev-pane"): the surfaces grid and tabs, and every surface (browser, terminal, files,
// diff, GitHub, mockups, references, history, device, agents and Ocio). Each surface stays in the DOM once it has
// opened, like the legacy; the CSS shows the one in data-surface, and a surface reads its data when it's opened.
export const SidePanel = ({
  usedReferenceIds = NO_REFERENCE_IDS,
  onUseReference,
}: SidePanelProps) => {
  useSidePanelLiveEvents();
  useSidePanelShortcuts();
  useOcio();
  const navigate = useNavigate();
  const workspaceId = useCurrentWorkspaceId();
  const workspaces = useQuery(workspacesQuery);
  const workspace: PanelWorkspace | undefined = workspaces.data?.find(
    (candidate) => candidate.id === workspaceId,
  );
  const { isOpen, surface, enterWorkspace } = useSidePanelStore(
    useShallow((state) => ({
      isOpen: state.isOpen,
      surface: state.surface,
      enterWorkspace: state.enterWorkspace,
    })),
  );
  const isActive = (candidate: Surface) => isOpen && surface === candidate;
  useQuery({
    ...terminalsQuery(workspaceId ?? ""),
    enabled: Boolean(workspaceId) && isOpen && TERMINAL_SURFACES.includes(surface),
  });

  useEffect(() => {
    enterWorkspace(workspaceId);
  }, [enterWorkspace, workspaceId]);

  // The conversation makes room for the pane (legacy .main.has-dev and body.dev-open).
  useEffect(() => {
    document.getElementById("main")?.classList.toggle("has-dev", isOpen);
    document.body.classList.toggle("dev-open", isOpen);
  }, [isOpen]);

  const openSession = useCallback(
    (sessionId: string) => {
      if (workspaceId)
        void navigate({ to: "/w/$workspaceId/s/$sessionId", params: { workspaceId, sessionId } });
    },
    [navigate, workspaceId],
  );

  return (
    <>
      <DevResizer isHidden={!isOpen} />
      <section className="dev-pane" id="dev-pane" data-surface={surface} hidden={!isOpen}>
        <SurfaceHead />
        <SurfaceMenu />
        <FilesSurface
          workspaceId={workspaceId}
          workspaceName={workspace?.name ?? ""}
          isActive={isActive("files")}
        />
        <OnceOpened open={isActive("diff")}>
          <DiffSurface workspaceId={workspaceId} isActive={isActive("diff")} />
        </OnceOpened>
        <OnceOpened open={isActive("agents")}>
          <AgentsSurface workspaceId={workspaceId} isActive={isActive("agents")} />
        </OnceOpened>
        <OnceOpened open={isActive("github")}>
          <GithubSurface workspaceId={workspaceId} isActive={isActive("github")} />
        </OnceOpened>
        <OnceOpened open={isActive("mockups")}>
          <MockupsSurface workspaceId={workspaceId} isActive={isActive("mockups")} />
        </OnceOpened>
        <ReferencesSurface
          workspace={workspace}
          usedReferenceIds={usedReferenceIds}
          onUseReference={onUseReference}
        />
        <HistorySurface
          workspaceId={workspaceId}
          isActive={isActive("history")}
          onOpenSession={openSession}
        />
        <OnceOpened open={isActive("music")}>
          <MusicSurface />
        </OnceOpened>
        <OnceOpened open={isActive("water")}>
          <WaterSurface />
        </OnceOpened>
        <OnceOpened open={isActive("video")}>
          <VideoSurface />
        </OnceOpened>
        <OnceOpened open={isActive("device")}>
          <DeviceSurface isActive={isActive("device")} />
        </OnceOpened>
        <OnceOpened open={isActive("bot")}>
          <BotSurface isActive={isActive("bot")} />
        </OnceOpened>
        <BrowserPreview />
        <TerminalPanel workspaceId={workspaceId} />
      </section>
    </>
  );
};
