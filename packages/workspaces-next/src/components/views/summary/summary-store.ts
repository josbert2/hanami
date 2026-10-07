import { create } from "zustand";
import type { SummaryPeriod } from "./summary-types";

interface SummaryState {
  period: SummaryPeriod;
  setPeriod: (period: SummaryPeriod) => void;
}

export const useSummaryStore = create<SummaryState>((set) => ({
  period: "today",
  setPeriod: (period) => set({ period }),
}));
