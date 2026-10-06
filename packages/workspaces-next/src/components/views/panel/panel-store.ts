import { create } from "zustand";

interface PanelState {
  periodDays: number;
  setPeriodDays: (periodDays: number) => void;
}

export const usePanelStore = create<PanelState>((set) => ({
  periodDays: 1,
  setPeriodDays: (periodDays) => set({ periodDays }),
}));
