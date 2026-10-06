import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRunsStore } from "@/live/runs-store";
import { EMPTY_MESSAGE_TEXT, QUEUE_SEND_DELAY_MS } from "./composer-constants";
import { postMessage, stopRun } from "./composer-queries";
import { composerActions } from "./composer-store";
import type { ComposerSettings, LibraryAgent, MessageRequest, QueueItem, SentRun } from "./composer-types";
import { rememberPrompt } from "./use-prompt-history";
import { attachedImages, composeMessageText, isUploadingAttachments } from "./utils/compose-message-text";

interface ComposerActionsOptions {
  workspaceId: string;
  sessionId: string | null;
  viewKey: string | null;
  viewedRunId: string | null;
  settings: ComposerSettings;
  agents: LibraryAgent[];
  onBeforeSend: () => void;
  onSent?: (run: SentRun, imageUrls: string[]) => void;
}

interface SendVariables {
  workspaceId: string;
  body: MessageRequest;
}

const queueKeyOf = (viewKey: string | null) => viewKey ?? "";

export const useComposerActions = ({ workspaceId, sessionId, viewKey, viewedRunId, settings, agents, onBeforeSend, onSent }: ComposerActionsOptions) => {
  const queryClient = useQueryClient();
  const sendMutation = useMutation({ mutationFn: ({ workspaceId: targetId, body }: SendVariables) => postMessage(targetId, body) });

  const acceptRun = (run: SentRun) => {
    useRunsStore.getState().receiveRun({ ...run, sessionId: run.sessionId ?? null });
    if (!run.sessionId) composerActions().rememberViewedRun(run.workspaceId, run.runId);
    void queryClient.invalidateQueries({ queryKey: ["workspaces", run.workspaceId, "sessions"] });
  };

  // Sending waits for uploads: the attachments blink so it's clear why nothing went out yet.
  const holdForUploads = () => {
    if (!isUploadingAttachments(composerActions().attachments)) return false;
    composerActions().pulseUploadWait();
    return true;
  };

  const sendPrompt = async (rawText: string) => {
    if (holdForUploads()) return;
    const { attachments } = composerActions();
    const text = composeMessageText(rawText, attachments, agents);
    const images = attachedImages(attachments);
    if (!text.trim() && !images.length) return;
    onBeforeSend();
    try {
      const run = await sendMutation.mutateAsync({ workspaceId, body: { text: text.trim() || EMPTY_MESSAGE_TEXT, images, sessionId, ...settings } });
      acceptRun(run);
      const imageUrls = attachments.flatMap((attachment) => (attachment.kind === "file" && attachment.isImage && attachment.url ? [attachment.url] : []));
      composerActions().replaceDraft("", []);
      rememberPrompt(rawText);
      onSent?.(run, imageUrls);
    } catch (error) {
      alert(error instanceof Error ? error.message : String(error));
    }
  };

  const enqueuePrompt = () => {
    if (holdForUploads()) return;
    const { text: rawText, attachments, queues, setQueue, replaceDraft } = composerActions();
    rememberPrompt(rawText);
    const text = composeMessageText(rawText, attachments, agents).trim();
    if (!text && !attachments.length) return;
    const key = queueKeyOf(viewKey);
    setQueue(key, [...(queues[key] ?? []), { id: crypto.randomUUID(), workspaceId, text, images: attachedImages(attachments), ...settings }]);
    replaceDraft("", []);
  };

  const sendNextQueued = async (key: string) => {
    const { queues, setQueue } = composerActions();
    const [next, ...rest] = queues[key] ?? [];
    if (!next) return;
    setQueue(key, rest);
    try {
      const run = await sendMutation.mutateAsync({
        workspaceId: next.workspaceId,
        body: { text: next.text, images: next.images, sessionId: key.startsWith("run:") ? null : key, model: next.model, effort: next.effort, access: next.access },
      });
      acceptRun(run);
      onSent?.(run, next.images.map((image) => `data:${image.mediaType};base64,${image.data}`));
    } catch {
      setQueue(key, [next, ...(composerActions().queues[key] ?? [])]);
    }
  };

  // The next queued message goes out once the run ends (an error holds the queue).
  const onRunEnded = (runKey: string, isError: boolean) => {
    if (isError || !composerActions().queues[runKey]?.length) return;
    window.setTimeout(() => void sendNextQueued(runKey), QUEUE_SEND_DELAY_MS);
  };

  // "Enviar ya" moves the item first and stops the current run, so it goes out right away.
  const sendQueuedNow = (item: QueueItem) => {
    const key = queueKeyOf(viewKey);
    const queue = composerActions().queues[key] ?? [];
    composerActions().setQueue(key, [item, ...queue.filter((candidate) => candidate.id !== item.id)]);
    if (viewedRunId) void stopRun(viewedRunId);
    else void sendNextQueued(key);
  };

  const removeQueued = (item: QueueItem) => {
    const key = queueKeyOf(viewKey);
    composerActions().setQueue(key, (composerActions().queues[key] ?? []).filter((candidate) => candidate.id !== item.id));
  };

  return { sendPrompt, enqueuePrompt, onRunEnded, sendQueuedNow, removeQueued, isSending: sendMutation.isPending };
};
