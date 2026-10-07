import { create } from "zustand";

interface PaletteState {
  isOpen: boolean;
  openCount: number;
  open: () => void;
  close: () => void;
  toggle: () => void;
}

// Each opening counts, so the palette starts clean every time (empty search, first row selected).
export const usePaletteStore = create<PaletteState>((set) => ({
  isOpen: false,
  openCount: 0,
  open: () => set((current) => ({ isOpen: true, openCount: current.openCount + 1 })),
  close: () => set({ isOpen: false }),
  toggle: () => set((current) => (current.isOpen ? { isOpen: false } : { isOpen: true, openCount: current.openCount + 1 })),
}));
