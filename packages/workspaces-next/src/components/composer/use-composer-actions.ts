import { useBotDelegationsStore } from "@/components/thread/bot-delegations-store";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { log } from "@/utils/log";
import { checklistNoteFor, markChecklistSent } from "@/components/thread/checklist/checklist-store";
import { useRunsStore } from "@/live/runs-store";
import { EMPTY_MESSAGE_TEXT, QUEUE_SEND_DELAY_MS } from "./composer-constants";
import { stopRun } from "@/api/stop-run";
import { steerRun } from "@/api/steer-run";
import { apiRequest } from "@/api/client";
import { postMessage } from "./composer-queries";
import { busySendOf, composerActions, restoredQueueKeys, useComposerStore } from "./composer-store";
import type { ComposerSettings, LibraryAgent, MessageRequest, QueueItem, SentRun } from "./composer-types";
import { rememberPrompt } from "./use-prompt-history";
import { usePendingPromptStore } from "@/components/thread/pending-prompt-store";
import { attachedImages, composeMessageText, isUploadingAttachments } from "./utils/compose-message-text";
import { resolveRunSettings } from "./utils/pick-auto-mode";

interface ComposerActionsOptions {
  workspaceId: string;
  sessionId: string | null;
  viewKey: string | null;
  viewedRunId: string | null;
  settings: ComposerSettings;
  agents: LibraryAgent[];
  onBeforeSend: () => void;
  onSent?: (run: SentRun, imageUrls: string[]) => void;
  delegateBot?: string;
  onBotResult?: (result: BotTaskResult) => void;
}

export interface BotTaskResult {
  ok: boolean;
  reason: string;
  bot?: { id: string; name: string };
  workspaceId?: string;
  runId?: string;
}

interface SendVariables {
  workspaceId: string;
  body: MessageRequest;
}

const queueKeyOf = (viewKey: string | null) => viewKey ?? "";
// What you marked in the session's checklists goes along at the end, so Claude knows (only with a real message).
const withChecklistNote = (text: string, sessionId: string | null) => {
  const note = text.trim() ? checklistNoteFor(sessionId) : "";
  return note ? `${text.trim()}\n\n${note}` : text;
};

export const BOT_MENTION = /(^|\s)@bot:([\w-]+)/;

export const useComposerActions = ({ workspaceId, sessionId, viewKey, viewedRunId, settings, agents, onBeforeSend, onSent, delegateBot, onBotResult }: ComposerActionsOptions) => {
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

  // Automático settles the mode per message; the workspace's agents only ride along where they can run (Full, Director).
  const runFor = (rawText: string, imageCount: number) => {
    const runSettings = resolveRunSettings(settings, rawText, imageCount);
    return { runSettings, runAgents: runSettings.mode === "full" || runSettings.mode === "director" ? agents : [] };
  };

  // Con un bot elegido en el composer, la tarea no corre aquí: el servidor ve si le toca a ese bot (o al indicado)
  // y la corre en su chat. Si no le toca a ninguno, el texto se queda en la caja y vuelve el motivo.
  const delegatePrompt = async (rawText: string, bot = delegateBot, force = false) => {
    const text = rawText.replace(BOT_MENTION, "$1").trim();
    if (!text) return;
    onBotResult?.({ ok: true, reason: "Viendo a qué bot le toca…" });
    try {
      const result = await apiRequest<BotTaskResult>(`/workspaces/${workspaceId}/bot-tarea`, { method: "POST", body: { text, bot, force, access: settings.access, model: settings.model } });
      onBotResult?.(result);
      if (!result.ok) return;
      // En el chat donde lo pediste queda la tarjeta del bot trabajando, como la de un subagente.
      if (sessionId && result.bot && result.workspaceId && result.runId) useBotDelegationsStore.getState().add(sessionId, { key: crypto.randomUUID(), botId: result.bot.id, workspaceId: result.workspaceId, runId: result.runId, text, at: Date.now() });
      rememberPrompt(rawText);
      composerActions().replaceDraft("", []);
      void queryClient.invalidateQueries({ queryKey: ["workspaces"] });
    } catch (error) {
      onBotResult?.({ ok: false, reason: error instanceof Error ? error.message : String(error) });
    }
  };

  const sendPrompt = async (rawText: string) => {
    // «@bot:id» en el texto se la pasa a ese bot, igual que elegirlo en el selector «Bot».
    const mentioned = rawText.trim().startsWith("/") ? undefined : BOT_MENTION.exec(rawText)?.[2];
    if (mentioned) return delegatePrompt(rawText, mentioned, true);
    if (delegateBot && !rawText.trim().startsWith("/")) return delegatePrompt(rawText);
    if (holdForUploads()) return;
    const { attachments } = composerActions();
    const { runSettings, runAgents } = runFor(rawText, attachedImages(attachments).length);
    const composed = composeMessageText(rawText, attachments, runAgents);
    const text = withChecklistNote(composed, sessionId);
    const images = attachedImages(attachments);
    if (!text.trim() && !images.length) return;
    onBeforeSend();
    const sentText = text.trim() || EMPTY_MESSAGE_TEXT;
    // In an open session the message leaves the box and shows in the thread right away; a failed send puts it back.
    if (sessionId) {
      usePendingPromptStore.getState().show(sessionId, sentText);
      composerActions().replaceDraft("", []);
    }
    try {
      const run = await sendMutation.mutateAsync({ workspaceId, body: { text: sentText, images, sessionId, ...runSettings } });
      acceptRun(run);
      if (text !== composed) markChecklistSent(sessionId);
      const imageUrls = attachments.flatMap((attachment) => (attachment.kind === "file" && attachment.isImage && attachment.url ? [attachment.url] : []));
      if (!sessionId) composerActions().replaceDraft("", []);
      rememberPrompt(rawText);
      onSent?.(run, imageUrls);
      const pending = usePendingPromptStore.getState().pending;
      if (pending) usePendingPromptStore.getState().settle(pending.item.id);
    } catch (error) {
      usePendingPromptStore.getState().clear();
      if (sessionId && !composerActions().text) composerActions().replaceDraft(rawText, attachments);
      alert(error instanceof Error ? error.message : String(error));
    }
  };

  const enqueuePrompt = () => {
    if (holdForUploads()) return null;
    const { text: rawText, attachments, queues, setQueue, replaceDraft } = composerActions();
    rememberPrompt(rawText);
    const { runSettings, runAgents } = runFor(rawText, attachedImages(attachments).length);
    const text = withChecklistNote(composeMessageText(rawText, attachments, runAgents), sessionId).trim();
    if (!text && !attachments.length) return null;
    markChecklistSent(sessionId);
    const key = queueKeyOf(viewKey);
    const item: QueueItem = { id: crypto.randomUUID(), workspaceId, text, images: attachedImages(attachments), ...runSettings };
    setQueue(key, [...(queues[key] ?? []), item]);
    replaceDraft("", []);
    return item;
  };

  const sendNextQueued = async (key: string) => {
    const { queues, setQueue } = composerActions();
    const [next, ...rest] = queues[key] ?? [];
    if (!next) return;
    setQueue(key, rest);
    try {
      const run = await sendMutation.mutateAsync({
        workspaceId: next.workspaceId,
        // A queued image alone (or one from before this fix) still needs some text: the server refuses an empty one.
        body: { text: next.text.trim() || EMPTY_MESSAGE_TEXT, images: next.images, sessionId: key.startsWith("run:") ? null : key, model: next.model, effort: next.effort, access: next.access, mode: next.mode, autoMode: next.autoMode },
      });
      acceptRun(run);
      log("info", "cola", "enviado desde la cola", { key, pending: rest.length });
      // A queue from another conversation goes out in the background: only the one on screen follows its new run.
      if (key === queueKeyOf(viewKey)) onSent?.(run, next.images.map((image) => `data:${image.mediaType};base64,${image.data}`));
    } catch (error) {
      log("warn", "cola", "no se pudo enviar; vuelve a la cola", { key, error: error instanceof Error ? error.message : String(error) });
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
    else void sendNowOrSteer(key, item);
  };

  // "Enviar ya" with no run on screen: the server may still be running one this view doesn't show (Claude carrying on by
  // itself after a background agent reported back). It refuses a new message then, so the item goes into that run.
  const sendNowOrSteer = async (key: string, item: QueueItem) => {
    const sessionId = key.startsWith("run:") ? null : key;
    const live = sessionId ? await apiRequest<{ live: { runId: string; sessionId: string | null }[] }>("/runs").catch(() => null) : null;
    const hidden = live?.live.find((run) => run.sessionId === sessionId);
    if (!hidden) return sendNextQueued(key);
    if (!(await steerRun(hidden.runId, item.text.trim() || EMPTY_MESSAGE_TEXT, item.images))) return;
    removeQueued(item);
    log("info", "cola", "enviado a la corrida que seguía sola", { key, runId: hidden.runId });
  };

  // Enter while Claude works, in "Enviar ya" mode: the message jumps the queue and the run stops so it goes out now.
  const interruptWithPrompt = () => {
    const item = enqueuePrompt();
    if (item) sendQueuedNow(item);
  };

  // A queue restored after a reload goes out once the live stream confirms nothing is running in that view.
  const hasHello = useRunsStore((state) => state.hasHello);
  const viewQueueLength = useComposerStore((state) => (viewKey ? (state.queues[queueKeyOf(viewKey)]?.length ?? 0) : 0));
  useEffect(() => {
    if (!viewKey || !hasHello || viewedRunId || !viewQueueLength) return;
    const key = queueKeyOf(viewKey);
    if (!restoredQueueKeys.delete(key)) return;
    log("info", "cola", "retomando la cola guardada", { key, pending: viewQueueLength });
    void sendNextQueued(key);
  }, [viewKey, hasHello, viewedRunId, viewQueueLength]);

  // Plan tasks sent from the checklist: they ride the queue (one message each) so the draft stays untouched and busy-send applies.
  const sendTasks = (texts: string[]) => {
    if (!texts.length) return;
    const key = queueKeyOf(viewKey);
    const items: QueueItem[] = texts.map((text) => ({ id: crypto.randomUUID(), workspaceId, text, images: [], ...resolveRunSettings(settings, text, 0) }));
    composerActions().setQueue(key, [...(composerActions().queues[key] ?? []), ...items]);
    if (!viewedRunId) void sendNextQueued(key);
    else if (busySendOf(composerActions(), viewKey) === "now" && items[0]) sendQueuedNow(items[0]);
    else if (busySendOf(composerActions(), viewKey) === "steer" && items[0]) {
      const steered = items[0];
      void steerRun(viewedRunId, steered.text).then((isSent) => {
        if (isSent) removeQueued(steered);
      });
    }
  };

  // Enter while Claude works, in "Corregir rumbo" mode: the draft reaches the running conversation without stopping it.
  // If the run no longer takes it (it just ended), the draft goes to the queue instead, so nothing is lost.
  const steerWithPrompt = async () => {
    if (holdForUploads() || !viewedRunId) return;
    const { text: rawText, attachments, replaceDraft } = composerActions();
    const images = attachedImages(attachments);
    const text = composeMessageText(rawText, attachments, runFor(rawText, images.length).runAgents).trim();
    if (!text) return;
    rememberPrompt(rawText);
    replaceDraft("", []);
    if (await steerRun(viewedRunId, text, images)) return;
    replaceDraft(rawText, attachments);
    enqueuePrompt();
  };

  const removeQueued = (item: QueueItem) => {
    const key = queueKeyOf(viewKey);
    composerActions().setQueue(key, (composerActions().queues[key] ?? []).filter((candidate) => candidate.id !== item.id));
  };

  return { sendPrompt, sendTasks, enqueuePrompt, interruptWithPrompt, steerWithPrompt, onRunEnded, sendQueuedNow, removeQueued, isSending: sendMutation.isPending };
};
