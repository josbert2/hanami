import { create } from "zustand";
import { readStoredJson } from "@/utils/read-stored-json";

const STORAGE_KEY = "lens-ws-continuar";

export interface ScheduledContinue {
  workspaceId: string;
  sessionId: string;
  at: number;
}

interface ContinueState {
  scheduled: Record<string, ScheduledContinue>;
  schedule: (entry: ScheduledContinue) => void;
  cancel: (sessionId: string) => void;
}

// The chats cut by the usage limit that continue on their own when it resets. Kept across reloads.
export const useContinueStore = create<ContinueState>((set) => ({
  scheduled: readStoredJson<Record<string, ScheduledContinue>>(STORAGE_KEY, {}),
  schedule: (entry) => set((current) => ({ scheduled: { ...current.scheduled, [entry.sessionId]: entry } })),
  cancel: (sessionId) =>
    set((current) => {
      const { [sessionId]: _removed, ...rest } = current.scheduled;
      return { scheduled: rest };
    }),
}));

useContinueStore.subscribe((state, previous) => {
  if (state.scheduled === previous.scheduled) return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state.scheduled));
  } catch {}
});
