import { create } from "zustand";

export interface TransitionTarget {
  name: string;
  color: string;
  detail: string;
}

export interface TransitionRun {
  phase: "cover" | "reveal";
  target: TransitionTarget;
  variant: string;
  fill: string;
  key: number;
}

interface ProfileTransitionState {
  run: TransitionRun | null;
  setRun: (run: TransitionRun | null) => void;
}

export const useProfileTransitionStore = create<ProfileTransitionState>((set) => ({
  run: null,
  setRun: (run) => set({ run }),
}));
