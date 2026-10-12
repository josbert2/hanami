import { create } from "zustand";

export interface BackgroundTask {
  id: string;
  description: string;
  toolUseId: string | null;
  agentType: string | null;
}

interface BackgroundEntry {
  workspaceId: string;
  tasks: BackgroundTask[];
  since: number;
}

interface BackgroundState {
  bySession: Record<string, BackgroundEntry>;
  receiveAll: (entries: (BackgroundEntry & { sessionId: string })[]) => void;
  receive: (sessionId: string, entry: BackgroundEntry) => void;
}

// Agents still working in the background after their run ended, by session (the server's "background" events and the
// list in "hello"). The thread shows them under the last answer until Claude picks up what they bring.
export const useBackgroundStore = create<BackgroundState>((set) => ({
  bySession: {},
  receiveAll: (entries) => set({ bySession: Object.fromEntries(entries.filter((entry) => entry.tasks.length).map(({ sessionId, ...entry }) => [sessionId, entry])) }),
  receive: (sessionId, entry) =>
    set((current) => {
      const bySession = { ...current.bySession };
      if (entry.tasks.length) bySession[sessionId] = entry;
      else delete bySession[sessionId];
      return { bySession };
    }),
}));

export const backgroundToolIds = (sessionId: string | null | undefined) =>
  new Set((sessionId ? useBackgroundStore.getState().bySession[sessionId]?.tasks : [])?.flatMap((task) => (task.toolUseId ? [task.toolUseId] : [])) ?? []);
