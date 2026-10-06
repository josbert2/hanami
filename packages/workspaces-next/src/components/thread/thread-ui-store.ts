import { create } from "zustand";

export type ThreadToggle = "traceExpanded" | "openTraceRows" | "openTaskRows" | "openTurnFolds" | "openChangeBars" | "expandedMessages";

interface ThreadUiState extends Record<ThreadToggle, Record<string, boolean>> {
  turnWindow: Record<string, number>;
  setToggle: (toggle: ThreadToggle, id: string, value: boolean) => void;
  setTurnWindow: (viewKey: string, size: number) => void;
}

// What you opened or folded in the thread, kept across re-renders and when you come back to a session.
export const useThreadUiStore = create<ThreadUiState>((set) => ({
  traceExpanded: {},
  openTraceRows: {},
  openTaskRows: {},
  openTurnFolds: {},
  openChangeBars: {},
  expandedMessages: {},
  turnWindow: {},
  setToggle: (toggle, id, value) => set((current) => ({ [toggle]: { ...current[toggle], [id]: value } })),
  setTurnWindow: (viewKey, size) => set((current) => ({ turnWindow: { ...current.turnWindow, [viewKey]: size } })),
}));
