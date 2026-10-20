import { create } from "zustand";
import { askBtw, closeBtw } from "@/api/btw";

// "/btw": a question on the side of the session you're looking at. It lives only while the sheet is open; nothing goes
// into the thread, its history or the session list. Idea from MonoCode's /btw (MIT, Copyright (c) 2026 Nick).

export interface BtwMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  isStreaming?: boolean;
  isError?: boolean;
  activity?: string;
}

interface BtwState {
  isOpen: boolean;
  workspaceId: string | null;
  sessionId: string | null;
  model: string | undefined;
  btwId: string | null;
  messages: BtwMessage[];
  isBusy: boolean;
  controller: AbortController | null;
  open: (target: { workspaceId: string; sessionId: string; model?: string }, question?: string) => void;
  ask: (question: string) => Promise<void>;
  close: () => void;
}

const TOOL_LABELS: Record<string, string> = { Read: "Leyendo un archivo", Grep: "Buscando en el código", Glob: "Buscando archivos" };

const patchLast = (messages: BtwMessage[], patch: (message: BtwMessage) => BtwMessage) => messages.map((message, index) => (index === messages.length - 1 ? patch(message) : message));

export const useBtwStore = create<BtwState>((set, get) => ({
  isOpen: false,
  workspaceId: null,
  sessionId: null,
  model: undefined,
  btwId: null,
  messages: [],
  isBusy: false,
  controller: null,
  open: (target, question) => {
    const current = get();
    const isSameSession = current.isOpen && current.workspaceId === target.workspaceId && current.sessionId === target.sessionId;
    if (!isSameSession) {
      current.close();
      set({ isOpen: true, workspaceId: target.workspaceId, sessionId: target.sessionId, model: target.model, btwId: null, messages: [] });
    }
    if (question?.trim()) void get().ask(question);
  },
  ask: async (question) => {
    const text = question.trim();
    const { workspaceId, sessionId, model, btwId, isBusy } = get();
    if (!text || !workspaceId || !sessionId || isBusy) return;
    const controller = new AbortController();
    set((state) => ({
      isBusy: true,
      controller,
      messages: [...state.messages, { id: crypto.randomUUID(), role: "user", text }, { id: crypto.randomUUID(), role: "assistant", text: "", isStreaming: true, activity: "Leyendo la sesión" }],
    }));
    const isCurrent = () => get().controller === controller;
    try {
      await askBtw({
        workspaceId,
        sessionId,
        text,
        btwId,
        model,
        signal: controller.signal,
        onEvent: (event) => {
          if (!isCurrent()) return;
          if (event.type === "start") set({ btwId: event.btwId });
          else if (event.type === "delta") set((state) => ({ messages: patchLast(state.messages, (message) => ({ ...message, text: message.text + event.text, activity: undefined })) }));
          else if (event.type === "tool") set((state) => ({ messages: patchLast(state.messages, (message) => ({ ...message, activity: TOOL_LABELS[event.name] ?? "Revisando" })) }));
          else if (event.type === "done") set((state) => ({ messages: patchLast(state.messages, (message) => ({ ...message, text: event.text || message.text, isStreaming: false, isError: event.isError, activity: undefined })) }));
          else if (event.type === "error") set((state) => ({ messages: patchLast(state.messages, (message) => ({ ...message, text: event.error, isStreaming: false, isError: true, activity: undefined })) }));
        },
      });
    } catch (error) {
      if (!isCurrent() || controller.signal.aborted) return;
      set((state) => ({ messages: patchLast(state.messages, (message) => ({ ...message, text: error instanceof Error ? error.message : String(error), isStreaming: false, isError: true, activity: undefined })) }));
    } finally {
      if (isCurrent()) set({ isBusy: false, controller: null });
    }
  },
  close: () => {
    const { btwId, controller, isOpen } = get();
    if (!isOpen) return;
    controller?.abort();
    if (btwId) void closeBtw(btwId);
    set({ isOpen: false, btwId: null, messages: [], isBusy: false, controller: null });
  },
}));

// "/btw <pregunta>" at the start of the composer (a bare "/btw" opens the sheet empty). Null when it isn't one.
export const btwQuestionOf = (text: string): string | null => {
  const match = /^\s*\/btw(?:\s+([\s\S]*))?$/i.exec(text);
  return match ? (match[1] ?? "").trim() : null;
};
