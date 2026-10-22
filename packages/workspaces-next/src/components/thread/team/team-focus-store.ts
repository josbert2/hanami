import { create } from "zustand";

interface TeamFocusStore {
  /** When the current focus block ends (ms epoch), or null. */
  endsAt: number | null;
  minutes: number;
  start: (minutes: number) => void;
  stop: () => void;
}

// The couches' focus mode (Gather's «Coworking»): a Pomodoro shared by every office you open in this window.
export const useTeamFocusStore = create<TeamFocusStore>((set) => ({
  endsAt: null,
  minutes: 25,
  start: (minutes) => set({ endsAt: Date.now() + minutes * 60_000, minutes }),
  stop: () => set({ endsAt: null }),
}));
