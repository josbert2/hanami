import { create } from "zustand";

interface SwitchOverride {
  boardAuto?: boolean;
  boardQueue?: boolean;
}

interface BoardState {
  openStackIds: string[];
  switchOverrides: Record<string, SwitchOverride>;
  toggleStack: (stackId: string) => void;
  overrideSwitch: (workspaceId: string, change: SwitchOverride) => void;
}

// What the board shows before the server confirms it: open stacks, and the switches you just flipped.
export const useBoardStore = create<BoardState>((set) => ({
  openStackIds: [],
  switchOverrides: {},
  toggleStack: (stackId) =>
    set((current) => ({ openStackIds: current.openStackIds.includes(stackId) ? current.openStackIds.filter((candidate) => candidate !== stackId) : [...current.openStackIds, stackId] })),
  overrideSwitch: (workspaceId, change) => set((current) => ({ switchOverrides: { ...current.switchOverrides, [workspaceId]: { ...current.switchOverrides[workspaceId], ...change } } })),
}));
