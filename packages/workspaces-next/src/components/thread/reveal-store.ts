import { create } from "zustand";

interface RevealTarget {
  sessionId: string;
  messageId: string;
}

interface RevealState {
  target: RevealTarget | null;
  reveal: (target: RevealTarget) => void;
  clear: () => void;
}

// A search hit to show in the thread: once its session is open, the thread scrolls to that message and flashes it.
export const useRevealStore = create<RevealState>((set) => ({
  target: null,
  reveal: (target) => set({ target }),
  clear: () => set({ target: null }),
}));
