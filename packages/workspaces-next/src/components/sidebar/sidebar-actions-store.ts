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
  /** Sessions «Nombrar con IA» is naming right now: their row shimmers until the title arrives. */
  namingSessionIds: string[];
  /** The session whose title is being edited in its row. */
  renamingSessionId: string | null;
  snoozeMenu: SnoozeMenuState | null;
  workspaceMenu: WorkspaceMenuState | null;
  /** The project «Nuevo worktree» is open for. */
  worktreeDialogFor: string | null;
  popPin: (id: string) => void;
  markRemoving: (sessionId: string, isRemoving: boolean) => void;
  markNaming: (sessionId: string, isNaming: boolean) => void;
  startRenaming: (sessionId: string) => void;
  stopRenaming: () => void;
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
  namingSessionIds: [],
  renamingSessionId: null,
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
  markNaming: (sessionId, isNaming) => {
    const others = get().namingSessionIds.filter((candidate) => candidate !== sessionId);
    set({ namingSessionIds: isNaming ? [...others, sessionId] : others });
  },
  startRenaming: (renamingSessionId) => set({ renamingSessionId }),
  stopRenaming: () => set({ renamingSessionId: null }),
  openSnoozeMenu: (snoozeMenu) => set({ snoozeMenu }),
  closeSnoozeMenu: () => set({ snoozeMenu: null }),
  openWorkspaceMenu: (workspaceMenu) => set({ workspaceMenu }),
  closeWorkspaceMenu: () => set({ workspaceMenu: null }),
  openWorktreeDialog: (worktreeDialogFor) => set({ worktreeDialogFor, workspaceMenu: null }),
  closeWorktreeDialog: () => set({ worktreeDialogFor: null }),
}));
