import { useNavigate } from "@tanstack/react-router";
import { useCallback, useMemo } from "react";
import { addComposerReference } from "@/components/composer/add-files";
import { Composer } from "@/components/composer/composer";
import { useComposerStore } from "@/components/composer/composer-store";
import type { ContextUsage, SentRun } from "@/components/composer/composer-types";
import { Island } from "@/components/island/island";
import { PinnedAsk } from "@/components/island/pinned-ask";
import { playCue } from "@/components/notify/utils/play-cue";
import { SidePanel } from "@/components/side-panel/side-panel";
import { useSidePanel } from "@/components/side-panel/side-panel-store";
import { useOpenFileInPanel } from "@/components/side-panel/use-open-file-in-panel";
import { ThreadMain } from "@/components/thread/thread-main";
import { useThreadStore } from "@/components/thread/thread-store";
import type { ThreadItem } from "@/components/thread/thread-types";
import { useCurrentSessionId, useCurrentWorkspaceId } from "@/hooks/use-current-workspace";
import { useRunsStore } from "@/live/runs-store";

// The thread and its composer: a sent message becomes a live run, rises to the top of the view and, once it has a
// session, the route follows it.
const EMPTY_ITEMS: ThreadItem[] = [];

const isContextUsage = (value: unknown): value is ContextUsage => typeof value === "object" && value !== null && "input" in value && "output" in value;

export const Conversation = () => {
  const workspaceId = useCurrentWorkspaceId();
  const sessionId = useCurrentSessionId();
  const navigate = useNavigate();
  const { isOpen: isDevOpen, toggle: toggleDev } = useSidePanel();
  const openFileInPanel = useOpenFileInPanel();
  const attachments = useComposerStore((store) => store.attachments);
  const usedReferenceIds = useMemo(() => attachments.flatMap((attachment) => (attachment.kind === "reference" ? [attachment.reference.id] : [])), [attachments]);
  const items = useThreadStore((store) => (sessionId ? (store.itemsByKey[sessionId] ?? EMPTY_ITEMS) : EMPTY_ITEMS));

  // What the composer needs from the transcript: your earlier messages (for ↑) and the session's token usage.
  const sessionPrompts = useMemo(() => items.flatMap((item) => (item.kind === "text" && item.role === "user" ? [item.text] : [])), [items]);
  const sessionUsage = useMemo(() => {
    const usageItem = items.find((item) => item.kind === "usage");
    const usage = usageItem && "usage" in usageItem ? usageItem.usage : null;
    return isContextUsage(usage) ? usage : null;
  }, [items]);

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

  return <ThreadMain sidePanel={<SidePanel usedReferenceIds={usedReferenceIds} onUseReference={addComposerReference} />} isDevOpen={isDevOpen} onToggleDev={toggleDev} onOpenFile={openFileInPanel} island={<><Island /><PinnedAsk /></>} composer={workspaceId ? <Composer workspaceId={workspaceId} sessionId={sessionId} sessionPrompts={sessionPrompts} sessionUsage={sessionUsage} onSent={onSent} /> : null} />;
};
