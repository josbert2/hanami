import { create } from "zustand";
import { log } from "@/utils/log";
import { readStoredJson } from "@/utils/read-stored-json";
import { BUSY_SEND_MAX_SESSIONS, BUSY_SEND_STORAGE_KEY, QUEUES_STORAGE_KEY } from "./composer-constants";
import type { BusySendMode, ComposerAttachment, ContextUsage, FileAttachment, QueueItem } from "./composer-types";

interface ComposerState {
  text: string;
  attachments: ComposerAttachment[];
  uploadWaitPulse: number;
  queues: Record<string, QueueItem[]>;
  busySendByKey: Record<string, BusySendMode>;
  usageByKey: Record<string, ContextUsage>;
  windowByModel: Record<string, number>;
  agentationPending: Record<string, number>;
  dismissedCompact: Record<string, boolean>;
  runIdByWorkspace: Record<string, string>;
  taskRequest: { texts: string[]; nonce: number } | null;
  setText: (text: string) => void;
  addAttachments: (attachments: ComposerAttachment[]) => void;
  updateFileAttachment: (attachmentId: string, patch: Partial<FileAttachment>) => void;
  removeAttachment: (attachmentId: string) => void;
  replaceDraft: (text: string, attachments: ComposerAttachment[]) => void;
  pulseUploadWait: () => void;
  setQueue: (key: string, queue: QueueItem[]) => void;
  setBusySend: (key: string, mode: BusySendMode) => void;
  moveQueue: (fromKey: string, toKey: string) => void;
  receiveUsage: (key: string, usage: Partial<ContextUsage>) => void;
  setAgentationPending: (pending: Record<string, number>) => void;
  dismissCompact: (key: string) => void;
  rememberViewedRun: (workspaceId: string, runId: string) => void;
  requestTaskSend: (texts: string[]) => void;
  clearTaskRequest: () => void;
}

// What Enter does while Claude works is each session's own (a session's view key): one picked in a tab doesn't
// follow you to the others. Kept in this browser only.
export const busySendOf = (state: Pick<ComposerState, "busySendByKey">, key: string | null | undefined): BusySendMode => (key ? state.busySendByKey[key] : undefined) ?? "queue";

const storedQueues = readStoredJson<Record<string, QueueItem[]>>(QUEUES_STORAGE_KEY, {});
const initialQueues = Object.fromEntries(Object.entries(storedQueues).filter(([, queue]) => Array.isArray(queue) && queue.length));

// Keys whose queue came back from a reload: their run may have ended meanwhile, so nothing else would send them.
export const restoredQueueKeys = new Set(Object.keys(initialQueues));

export const useComposerStore = create<ComposerState>((set) => ({
  text: "",
  attachments: [],
  uploadWaitPulse: 0,
  queues: initialQueues,
  busySendByKey: readStoredJson<Record<string, BusySendMode>>(BUSY_SEND_STORAGE_KEY, {}),
  usageByKey: {},
  windowByModel: {},
  agentationPending: {},
  dismissedCompact: {},
  runIdByWorkspace: {},
  taskRequest: null,
  setText: (text) => set({ text }),
  addAttachments: (attachments) => set((current) => ({ attachments: [...current.attachments, ...attachments] })),
  updateFileAttachment: (attachmentId, patch) =>
    set((current) => ({
      attachments: current.attachments.map((attachment) => (attachment.kind === "file" && attachment.id === attachmentId ? { ...attachment, ...patch } : attachment)),
    })),
  removeAttachment: (attachmentId) => set((current) => ({ attachments: current.attachments.filter((attachment) => attachment.id !== attachmentId) })),
  replaceDraft: (text, attachments) => set({ text, attachments }),
  pulseUploadWait: () => set((current) => ({ uploadWaitPulse: current.uploadWaitPulse + 1 })),
  setQueue: (key, queue) => set((current) => ({ queues: { ...current.queues, [key]: queue } })),
  setBusySend: (key, mode) =>
    set((current) => {
      const { [key]: _previous, ...rest } = current.busySendByKey;
      const busySendByKey = Object.fromEntries([...Object.entries(rest), ...(mode === "queue" ? [] : [[key, mode]])].slice(-BUSY_SEND_MAX_SESSIONS));
      try {
        localStorage.setItem(BUSY_SEND_STORAGE_KEY, JSON.stringify(busySendByKey));
      } catch {}
      return { busySendByKey };
    }),
  moveQueue: (fromKey, toKey) =>
    set((current) => {
      const moved = current.queues[fromKey];
      if (!moved) return current;
      const { [fromKey]: _removed, ...rest } = current.queues;
      return { queues: { ...rest, [toKey]: moved } };
    }),
  receiveUsage: (key, usage) =>
    set((current) => {
      const merged = { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, ...current.usageByKey[key], ...usage };
      const windowByModel = usage.contextWindow && usage.model ? { ...current.windowByModel, [usage.model]: usage.contextWindow } : current.windowByModel;
      return { usageByKey: { ...current.usageByKey, [key]: merged }, windowByModel };
    }),
  setAgentationPending: (pending) => set({ agentationPending: pending }),
  dismissCompact: (key) => set((current) => ({ dismissedCompact: { ...current.dismissedCompact, [key]: true } })),
  rememberViewedRun: (workspaceId, runId) => set((current) => ({ runIdByWorkspace: { ...current.runIdByWorkspace, [workspaceId]: runId } })),
  requestTaskSend: (texts) => set({ taskRequest: { texts, nonce: Date.now() } }),
  clearTaskRequest: () => set({ taskRequest: null }),
}));

export const composerActions = () => useComposerStore.getState();

useComposerStore.subscribe((state, previous) => {
  if (state.queues === previous.queues) return;
  const nonEmpty = Object.fromEntries(Object.entries(state.queues).filter(([, queue]) => queue.length));
  try {
    localStorage.setItem(QUEUES_STORAGE_KEY, JSON.stringify(nonEmpty));
  } catch (error) {
    log("warn", "cola", "no se pudo guardar la cola (¿imágenes muy pesadas?)", { error: error instanceof Error ? error.message : String(error) });
  }
});
