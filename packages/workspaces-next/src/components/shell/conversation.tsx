import { useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useCallback, useMemo, useState } from "react";
import { useShallow } from "zustand/react/shallow";
import { workspacesQuery } from "@/api/queries";
import { addComposerReference } from "@/components/composer/add-files";
import { Composer } from "@/components/composer/composer";
import { useComposerStore } from "@/components/composer/composer-store";
import type { ContextUsage, SentRun } from "@/components/composer/composer-types";
import { BtwSheet } from "@/components/btw/btw-sheet";
import { AgentProfileDialog } from "@/components/dialogs/agent-profile-dialog";
import { useDialogsStore } from "@/components/dialogs/dialogs-store";
import { MemoryDialog, openMemoryDialog } from "@/components/dialogs/memory-dialog";
import { openWithLens } from "@/components/dialogs/open-with-lens";
import { Island } from "@/components/island/island";
import { PinnedAsk } from "@/components/island/pinned-ask";
import { playCue } from "@/components/notify/utils/play-cue";
import { SidePanel } from "@/components/side-panel/side-panel";
import { useSidePanel } from "@/components/side-panel/side-panel-store";
import { useOpenFileInPanel } from "@/components/side-panel/use-open-file-in-panel";
import { ImageZoom } from "@/components/thread/image-zoom";
import { SplitPane } from "@/components/thread/split-pane";
import { useSplitViewStore } from "@/components/thread/split-view-store";
import { ThreadMain } from "@/components/thread/thread-main";
import { useThreadStore } from "@/components/thread/thread-store";
import type { ThreadItem } from "@/components/thread/thread-types";
import { useRewind } from "@/components/thread/use-rewind";
import { useViewRun } from "@/components/thread/use-view-run";
import { useGoToView } from "@/hooks/use-go-to-view";
import { useCurrentSessionId, useCurrentWorkspaceId } from "@/hooks/use-current-workspace";
import { useRunsStore } from "@/live/runs-store";

// The thread and its composer: a sent message becomes a live run, rises to the top of the view and, once it has a
// session, the route follows it.
const EMPTY_ITEMS: ThreadItem[] = [];

// Selectors run on every store change (each streaming frame too): the prompts of a list are worked out once per list.
const promptsByItems = new WeakMap<ThreadItem[], string[]>();
const promptsOf = (items: ThreadItem[]) => {
  let prompts = promptsByItems.get(items);
  if (!prompts) {
    prompts = items.flatMap((item) => (item.kind === "text" && item.role === "user" ? [item.text] : []));
    promptsByItems.set(items, prompts);
  }
  return prompts;
};

const isContextUsage = (value: unknown): value is ContextUsage => typeof value === "object" && value !== null && "input" in value && "output" in value;

export const Conversation = () => {
  const workspaceId = useCurrentWorkspaceId();
  const sessionId = useCurrentSessionId();
  const navigate = useNavigate();
  const { isOpen: isDevOpen, toggle: toggleDev } = useSidePanel();
  const openFileInPanel = useOpenFileInPanel();
  const attachments = useComposerStore((store) => store.attachments);
  const usedReferenceIds = useMemo(() => attachments.flatMap((attachment) => (attachment.kind === "reference" ? [attachment.reference.id] : [])), [attachments]);
  const goToView = useGoToView();
  const workspaces = useQuery(workspacesQuery);
  const viewRun = useViewRun(workspaceId, sessionId);
  const [zoomSource, setZoomSource] = useState<string | null>(null);
  // Vista dividida: the second session, unless it is the one already open on the left.
  const splitTab = useSplitViewStore((store) => store.other);
  const isSplit = Boolean(splitTab && sessionId && splitTab.sessionId !== sessionId);
  const closeZoom = useCallback(() => setZoomSource(null), []);
  const rewind = useRewind(workspaceId);
  const openNewWorkspace = useDialogsStore((store) => store.openNewWorkspace);
  // What the composer needs from the transcript: your earlier messages (for ↑) and the session's token usage. Selected
  // (not the whole list), so a tool event doesn't re-render the composer, the island and the side panel.
  const sessionPrompts = useThreadStore(useShallow((store) => promptsOf(sessionId ? (store.itemsByKey[sessionId] ?? EMPTY_ITEMS) : EMPTY_ITEMS)));
  const rawUsage = useThreadStore((store) => {
    const usageItem = (sessionId ? (store.itemsByKey[sessionId] ?? EMPTY_ITEMS) : EMPTY_ITEMS).find((item) => item.kind === "usage");
    return usageItem && "usage" in usageItem ? usageItem.usage : null;
  });
  const sessionUsage = isContextUsage(rawUsage) ? rawUsage : null;

  const onSent = useCallback(
    (run: SentRun, imageUrls: string[]) => {
      playCue("send");
      useRunsStore.getState().receiveRun(run);
      const thread = useThreadStore.getState();
      thread.setAnchorRunId(run.runId);
      if (imageUrls.length) thread.rememberSentImages(`${run.runId}-prompt`, imageUrls);
      if (run.sessionId && run.sessionId !== sessionId) void navigate({ to: "/w/$workspaceId/s/$sessionId", params: { workspaceId: run.workspaceId, sessionId: run.sessionId } });
    },
    [navigate, sessionId],
  );

  const openLens = useCallback(() => {
    const workspace = workspaces.data?.find((candidate) => candidate.id === workspaceId);
    if (workspace) void openWithLens(workspace, sessionId);
  }, [workspaces.data, workspaceId, sessionId]);
  const learnSession = useCallback(() => openMemoryDialog(workspaceId, sessionId), [workspaceId, sessionId]);
  const openBoard = useCallback(() => void goToView("board"), [goToView]);
  const rewindTo = useCallback((checkpointId: string, userItemId: string, text: string) => void rewind(checkpointId, userItemId, text), [rewind]);

  return (
    <>
      <ThreadMain
        sidePanel={<SidePanel usedReferenceIds={usedReferenceIds} onUseReference={addComposerReference} />}
        isDevOpen={isDevOpen}
        onToggleDev={toggleDev}
        onOpenFile={openFileInPanel}
        onOpenLens={openLens}
        onLearnSession={learnSession}
        onOpenBoard={openBoard}
        onNewWorkspace={openNewWorkspace}
        onZoomImage={setZoomSource}
        onRewind={rewindTo}
        splitPane={isSplit && splitTab ? <SplitPane key={splitTab.sessionId} tab={splitTab} onOpenFile={openFileInPanel} onZoomImage={setZoomSource} /> : null}
        island={
          <>
            <Island />
            <PinnedAsk />
          </>
        }
        composer={
          workspaceId ? (
            <Composer workspaceId={workspaceId} sessionId={sessionId} runId={sessionId ? undefined : (viewRun?.runId ?? null)} sessionPrompts={sessionPrompts} sessionUsage={sessionUsage} ownDropTarget={false} onSent={onSent} />
          ) : null
        }
      />
      <ImageZoom source={zoomSource} onClose={closeZoom} />
      <MemoryDialog />
      <AgentProfileDialog />
      <BtwSheet workspaceId={workspaceId} sessionId={sessionId} />
    </>
  );
};
