import { create } from "zustand";

interface CodeSearchState {
  isOpen: boolean;
  open: () => void;
  close: () => void;
}

// The big search view (⌘⇧F or the composer chip's menu): one for the whole app.
export const useCodeSearchStore = create<CodeSearchState>((set) => ({
  isOpen: false,
  open: () => set({ isOpen: true }),
  close: () => set({ isOpen: false }),
}));
