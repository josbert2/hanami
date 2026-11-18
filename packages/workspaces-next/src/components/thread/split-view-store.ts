import { create } from "zustand";
import type { SessionTab } from "./thread-types";

const SPLIT_VIEW_KEY = "lens-ws-split-view";
export const SPLIT_MIN_PERCENT = 28;
export const SPLIT_MAX_PERCENT = 72;
const SPLIT_DEFAULT_PERCENT = 50;

// Vista dividida, like Chrome's: the open session on the left and a second one on the right, with a divider you drag.
// Only the left one (the route's) has the composer; «Escribir aquí» swaps them.
interface SplitViewState {
  other: SessionTab | null;
  percent: number;
  open: (tab: SessionTab) => void;
  close: () => void;
  setPercent: (percent: number) => void;
}

const read = (): { other: SessionTab | null; percent: number } => {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(SPLIT_VIEW_KEY) ?? "null");
    if (saved && typeof saved === "object" && "percent" in saved && typeof saved.percent === "number") {
      const other = "other" in saved && saved.other && typeof saved.other === "object" && "sessionId" in saved.other ? (saved.other as SessionTab) : null;
      return { other, percent: saved.percent };
    }
  } catch {}
  return { other: null, percent: SPLIT_DEFAULT_PERCENT };
};

const save = (state: { other: SessionTab | null; percent: number }) => {
  try {
    localStorage.setItem(SPLIT_VIEW_KEY, JSON.stringify(state));
  } catch {}
};

export const useSplitViewStore = create<SplitViewState>((set, get) => ({
  ...read(),
  open: (tab) => {
    const other = { workspaceId: tab.workspaceId, sessionId: tab.sessionId, title: tab.title };
    save({ other, percent: get().percent });
    set({ other });
  },
  close: () => {
    save({ other: null, percent: get().percent });
    set({ other: null });
  },
  setPercent: (value) => {
    const percent = Math.min(SPLIT_MAX_PERCENT, Math.max(SPLIT_MIN_PERCENT, value));
    save({ other: get().other, percent });
    set({ percent });
  },
}));
