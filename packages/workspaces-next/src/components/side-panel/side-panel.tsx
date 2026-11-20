import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect } from "react";
import { useShallow } from "zustand/react/shallow";
import { workspacesQuery } from "@/api/queries";
import { useCurrentWorkspaceId } from "@/hooks/use-current-workspace";
import { AgentsSurface } from "./agents-surface";
import { BotSurface } from "@/components/bots/bot-surface";
import { BrowserPreview } from "./browser-preview";
import { DevResizer } from "./dev-resizer";
import { DeviceSurface } from "./device-surface";
import { DiffSurface } from "./diff-surface";
import { FilesSurface } from "./files-surface";
import { GithubSurface } from "./github-surface";
import { HistorySurface } from "./history-surface";
import { MockupsSurface } from "./mockups-surface";
import { MusicSurface } from "./ocio/music-surface";
import { useOcio } from "./ocio/use-ocio";
import { VideoSurface } from "./ocio/video-surface";
import { WaterSurface } from "./ocio/water-surface";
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
const TERMINAL_SURFACES: Surface[] = ["terminal", "browser"];

// The thread's side pane (legacy "dev-pane"): the surfaces grid and tabs, and every surface (browser, terminal, files,
// diff, GitHub, mockups, references, history, device, agents and Ocio). Each surface is always in the DOM, like the
// legacy; the CSS shows the one in data-surface, and a surface reads its data when it's opened.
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
        <DiffSurface workspaceId={workspaceId} isActive={isActive("diff")} />
        <AgentsSurface workspaceId={workspaceId} isActive={isActive("agents")} />
        <GithubSurface workspaceId={workspaceId} isActive={isActive("github")} />
        <MockupsSurface workspaceId={workspaceId} isActive={isActive("mockups")} />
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
        <MusicSurface />
        <WaterSurface />
        <VideoSurface />
        <DeviceSurface isActive={isActive("device")} />
        <BotSurface isActive={isActive("bot")} />
        <BrowserPreview />
        <TerminalPanel workspaceId={workspaceId} />
      </section>
    </>
  );
};
