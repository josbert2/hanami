import { create } from "zustand";

// Plan tasks picked to send together; keyed by list so another plan starts clean.
interface TaskPickState {
  listId: string | null;
  picked: Record<string, string>;
  toggle: (listId: string, key: string, text: string) => void;
  clear: () => void;
}

export const useTaskPickStore = create<TaskPickState>((set) => ({
  listId: null,
  picked: {},
  toggle: (listId, key, text) =>
    set((current) => {
      const picked = current.listId === listId ? { ...current.picked } : {};
      if (picked[key]) delete picked[key];
      else picked[key] = text;
      return { listId, picked };
    }),
  clear: () => set({ listId: null, picked: {} }),
}));
