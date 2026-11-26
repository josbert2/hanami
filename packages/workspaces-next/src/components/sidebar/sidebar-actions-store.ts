import { create } from "zustand";
import { PIN_POP_MS } from "./sidebar-constants";

interface SnoozeMenuState {
  sessionId: string;
  left: number;
  top: number;
}

interface WorkspaceMenuState {
  workspaceId: string;
  x: number;
  y: number;
}

interface SidebarActionsState {
  justPinnedId: string | null;
  removingSessionIds: string[];
  snoozeMenu: SnoozeMenuState | null;
  workspaceMenu: WorkspaceMenuState | null;
  /** The project «Nuevo worktree» is open for. */
  worktreeDialogFor: string | null;
  popPin: (id: string) => void;
  markRemoving: (sessionId: string, isRemoving: boolean) => void;
  openSnoozeMenu: (menu: SnoozeMenuState) => void;
  closeSnoozeMenu: () => void;
  openWorkspaceMenu: (menu: WorkspaceMenuState) => void;
  closeWorkspaceMenu: () => void;
  openWorktreeDialog: (workspaceId: string) => void;
  closeWorktreeDialog: () => void;
}

export const useSidebarActionsStore = create<SidebarActionsState>((set, get) => ({
  justPinnedId: null,
  removingSessionIds: [],
  snoozeMenu: null,
  workspaceMenu: null,
  worktreeDialogFor: null,
  // The pin keeps its pop class long enough for the animation to finish, even across the re-render the save causes.
  popPin: (justPinnedId) => {
    set({ justPinnedId });
    window.setTimeout(() => get().justPinnedId === justPinnedId && set({ justPinnedId: null }), PIN_POP_MS);
  },
  markRemoving: (sessionId, isRemoving) => {
    const others = get().removingSessionIds.filter((candidate) => candidate !== sessionId);
    set({ removingSessionIds: isRemoving ? [...others, sessionId] : others });
  },
  openSnoozeMenu: (snoozeMenu) => set({ snoozeMenu }),
  closeSnoozeMenu: () => set({ snoozeMenu: null }),
  openWorkspaceMenu: (workspaceMenu) => set({ workspaceMenu }),
  closeWorkspaceMenu: () => set({ workspaceMenu: null }),
  openWorktreeDialog: (worktreeDialogFor) => set({ worktreeDialogFor, workspaceMenu: null }),
  closeWorktreeDialog: () => set({ worktreeDialogFor: null }),
}));
