import { create } from "zustand";

// The floating theme editor (tema-view.tsx) over the real app: open with the theme you made to edit, or null for a new
// one from the current theme. Apart from the editor so Ajustes can open it without loading it.
interface TemaState {
  isOpen: boolean;
  themeId: string | null;
  open: (themeId: string | null) => void;
  close: () => void;
}

export const useTemaStore = create<TemaState>((set) => ({
  isOpen: false,
  themeId: null,
  open: (themeId) => set({ isOpen: true, themeId }),
  close: () => set({ isOpen: false }),
}));
