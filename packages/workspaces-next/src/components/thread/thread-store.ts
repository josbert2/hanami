import { create } from "zustand";
import type { Checkpoint, IncomingItem, ThreadItem, ToolItem } from "./thread-types";

/** Tokens y tiempo pensando del turno en vivo (evento «progress» del servidor). */
export interface RunProgress {
  tokens: number;
  thoughtMs: number;
  thinking: boolean;
  at: number;
}

interface ThreadState {
  itemsByKey: Record<string, ThreadItem[]>;
  loadedKeys: Record<string, boolean>;
  cachedByKey: Record<string, ThreadItem[]>;
  /** Loaded sessions that may have missed live events (a reconnect the server couldn't replay): re-read on opening. */
  staleKeys: Record<string, boolean>;
  streamingByRun: Record<string, string>;
  thinkingByRun: Record<string, string>;
  progressByRun: Record<string, RunProgress>;
  checkpointsByWorkspace: Record<string, Checkpoint[]>;
  sentImages: Record<string, string[]>;
  anchorRunId: string | null;
  runsBehindNewSession: Record<string, string[]>;
  receiveSession: (key: string, items: ThreadItem[], options?: { replace?: boolean }) => void;
  showCached: (key: string, items: ThreadItem[]) => void;
  markLoadedStale: () => void;
  appendItems: (key: string, items: IncomingItem[]) => void;
  updateToolInput: (key: string, toolId: string, writing: { chars: number; preview: string }) => void;
  appendStreaming: (deltas: Record<string, string>) => void;
  appendThinking: (runId: string, text: string, maxChars: number) => void;
  clearRunText: (runId: string, which: "streaming" | "thinking" | "both") => void;
  setProgress: (runId: string, progress: RunProgress) => void;
  moveRunItems: (runId: string, sessionId: string) => void;
  settleRunningTools: (key: string, keepIds?: Set<string>) => void;
  receiveCheckpoints: (workspaceId: string, checkpoints: Checkpoint[]) => void;
  addCheckpoint: (checkpoint: Checkpoint) => void;
  rememberSentImages: (itemId: string, urls: string[]) => void;
  setAnchorRunId: (runId: string | null) => void;
  startNewSessionOver: (workspaceId: string, runId: string) => void;
  forgetNewSession: (workspaceId: string) => void;
}

// A full re-read (a reconnect, a stale session) while a message you just sent is still being read by Claude: the
// transcript doesn't have it yet, and replacing the thread made it vanish. That turn (its prompt and what came live
// after it) stays at the end until the transcript has the prompt.
const PROMPT_ID = /-prompt$/;
const isUserText = (item: ThreadItem): item is ThreadItem & { kind: "text"; role: "user"; text: string; at?: number } => item.kind === "text" && "role" in item && item.role === "user";
const unsavedTurn = (live: ThreadItem[], saved: ThreadItem[]) => {
  const promptIndex = live.findLastIndex((item) => PROMPT_ID.test(item.id));
  const prompt = live[promptIndex];
  if (!prompt || !isUserText(prompt)) return [];
  const head = prompt.text.trim().slice(0, 80);
  const isSaved = saved.some((item) => item.id === prompt.id || (isUserText(item) && ((head && item.text.includes(head)) || (prompt.at && item.at && item.at >= prompt.at - 5000))));
  if (isSaved) return [];
  const savedIds = new Set(saved.map((item) => item.id));
  return live.slice(promptIndex).filter((item) => !savedIds.has(item.id));
};

const withoutKey = <Value>(record: Record<string, Value>, key: string) => Object.fromEntries(Object.entries(record).filter(([candidate]) => candidate !== key));

const updateToolById = (list: ThreadItem[], toolId: string, update: (tool: ToolItem) => ToolItem) => {
  const topIndex = list.findIndex((candidate) => candidate.kind === "tool" && candidate.id === toolId);
  const top = list[topIndex];
  if (top?.kind === "tool") return list.with(topIndex, update(top));
  const parentIndex = list.findIndex((candidate) => candidate.kind === "tool" && (candidate.children ?? []).some((child) => child.id === toolId));
  const parent = list[parentIndex];
  if (parent?.kind !== "tool") return list;
  return list.with(parentIndex, { ...parent, children: (parent.children ?? []).map((child) => (child.id === toolId ? update(child) : child)) });
};

const applyItem = (list: ThreadItem[], item: IncomingItem): ThreadItem[] => {
  if (item.kind === "tool-result") {
    return updateToolById(list, item.id, (tool) => ({ ...tool, status: item.isError ? "error" : item.background ? "running" : "done", output: item.output }));
  }
  if (item.kind === "tool-done") return updateToolById(list, item.id, (tool) => ({ ...tool, status: item.isError ? "error" : "done" }));
  if (item.kind === "tool" && item.parent) {
    const parentId = item.parent;
    const parentIndex = list.findIndex((candidate) => candidate.kind === "tool" && candidate.id === parentId);
    const parent = list[parentIndex];
    if (parent?.kind !== "tool" || (parent.children ?? []).some((child) => child.id === item.id)) return list;
    return list.with(parentIndex, { ...parent, children: [...(parent.children ?? []), item] });
  }
  const existingIndex = list.findIndex((candidate) => candidate.id === item.id);
  const existing = list[existingIndex];
  // The provisional row from tool-start becomes the real tool in place, so nothing jumps.
  if (existing?.kind === "tool" && existing.pending && item.kind === "tool") return list.with(existingIndex, { ...existing, ...item, pending: undefined, writing: undefined });
  return existing ? list : [...list, item];
};

// Tools still "running" when their run ends are over too, except background agents that keep working (keepIds).
const settleTool = (tool: ToolItem, keepIds?: Set<string>): ToolItem => {
  if (keepIds?.has(tool.id)) return tool;
  const children = tool.children?.some((child) => child.status === "running") ? tool.children.map((child) => settleTool(child, keepIds)) : tool.children;
  return tool.status === "running" || children !== tool.children ? { ...tool, status: tool.status === "running" ? "done" : tool.status, children } : tool;
};

export const useThreadStore = create<ThreadState>((set) => ({
  itemsByKey: {},
  loadedKeys: {},
  cachedByKey: {},
  staleKeys: {},
  streamingByRun: {},
  thinkingByRun: {},
  progressByRun: {},
  checkpointsByWorkspace: {},
  sentImages: {},
  anchorRunId: null,
  runsBehindNewSession: {},
  receiveSession: (key, items, options) =>
    set((current) => {
      if (current.loadedKeys[key] && !options?.replace) return current;
      // Live items that arrived before the transcript was loaded stay at the end.
      const serverIds = new Set(items.map((item) => item.id));
      const liveOnly = options?.replace ? unsavedTurn(current.itemsByKey[key] ?? [], items) : (current.itemsByKey[key] ?? []).filter((item) => !serverIds.has(item.id));
      return { itemsByKey: { ...current.itemsByKey, [key]: [...items, ...liveOnly] }, loadedKeys: { ...current.loadedKeys, [key]: true }, cachedByKey: withoutKey(current.cachedByKey, key), staleKeys: withoutKey(current.staleKeys, key) };
    }),
  markLoadedStale: () => set((current) => ({ staleKeys: Object.fromEntries(Object.keys(current.loadedKeys).map((key) => [key, true])) })),
  // The last saved copy, shown only until the server's transcript lands.
  showCached: (key, items) => set((current) => (current.loadedKeys[key] ? current : { cachedByKey: { ...current.cachedByKey, [key]: items } })),
  appendItems: (key, items) =>
    set((current) => ({ itemsByKey: { ...current.itemsByKey, [key]: items.reduce(applyItem, current.itemsByKey[key] ?? []) } })),
  updateToolInput: (key, toolId, writing) =>
    set((current) => {
      const list = current.itemsByKey[key];
      if (!list) return current;
      // Only the provisional row grows; once the real tool landed, a late chunk is ignored.
      const next = updateToolById(list, toolId, (tool) => (tool.pending ? { ...tool, writing } : tool));
      return next === list ? current : { itemsByKey: { ...current.itemsByKey, [key]: next } };
    }),
  appendStreaming: (deltas) =>
    set((current) => ({
      streamingByRun: { ...current.streamingByRun, ...Object.fromEntries(Object.entries(deltas).map(([runId, text]) => [runId, (current.streamingByRun[runId] ?? "") + text])) },
      thinkingByRun: Object.fromEntries(Object.entries(current.thinkingByRun).filter(([runId]) => !(runId in deltas))),
    })),
  setProgress: (runId, progress) => set((current) => ({ progressByRun: { ...current.progressByRun, [runId]: progress } })),
  appendThinking: (runId, text, maxChars) => set((current) => ({ thinkingByRun: { ...current.thinkingByRun, [runId]: ((current.thinkingByRun[runId] ?? "") + text).slice(-maxChars) } })),
  clearRunText: (runId, which) =>
    set((current) => ({
      streamingByRun: which === "thinking" ? current.streamingByRun : withoutKey(current.streamingByRun, runId),
      thinkingByRun: which === "streaming" ? current.thinkingByRun : withoutKey(current.thinkingByRun, runId),
    })),
  settleRunningTools: (key, keepIds) =>
    set((current) => {
      const list = current.itemsByKey[key];
      if (!list) return current;
      const settled = list.map((item) => (item.kind === "tool" ? settleTool(item, keepIds) : item));
      return settled.some((item, index) => item !== list[index]) ? { itemsByKey: { ...current.itemsByKey, [key]: settled } } : current;
    }),
  moveRunItems: (runId, sessionId) =>
    set((current) => {
      const oldKey = `run:${runId}`;
      const moving = current.itemsByKey[oldKey];
      if (!moving) return current;
      // A brand-new session you started here (its first message is this run's prompt) is what already arrived live:
      // like the legacy, it isn't fetched again. A run that only learned its session later (Claude carrying on by
      // itself in an existing one) leaves it unloaded, so its history is read and these items stay at the end.
      const isNewHere = !current.itemsByKey[sessionId]?.length && moving.some((item) => item.id === `${runId}-prompt`);
      const loadedKeys = isNewHere || current.loadedKeys[sessionId] ? { ...current.loadedKeys, [sessionId]: true } : current.loadedKeys;
      return { itemsByKey: { ...withoutKey(current.itemsByKey, oldKey), [sessionId]: [...(current.itemsByKey[sessionId] ?? []), ...moving] }, loadedKeys };
    }),
  receiveCheckpoints: (workspaceId, checkpoints) => set((current) => ({ checkpointsByWorkspace: { ...current.checkpointsByWorkspace, [workspaceId]: checkpoints } })),
  addCheckpoint: (checkpoint) =>
    set((current) => ({ checkpointsByWorkspace: { ...current.checkpointsByWorkspace, [checkpoint.workspaceId]: [...(current.checkpointsByWorkspace[checkpoint.workspaceId] ?? []), checkpoint] } })),
  rememberSentImages: (itemId, urls) => set((current) => ({ sentImages: { ...current.sentImages, [itemId]: urls } })),
  setAnchorRunId: (anchorRunId) => set({ anchorRunId }),
  startNewSessionOver: (workspaceId, runId) =>
    set((current) => ({ runsBehindNewSession: { ...current.runsBehindNewSession, [workspaceId]: [...(current.runsBehindNewSession[workspaceId] ?? []), runId] } })),
  forgetNewSession: (workspaceId) => set((current) => (current.runsBehindNewSession[workspaceId] ? { runsBehindNewSession: withoutKey(current.runsBehindNewSession, workspaceId) } : current)),
}));
