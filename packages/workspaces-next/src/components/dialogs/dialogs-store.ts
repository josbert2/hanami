import { create } from "zustand";

interface DialogsState {
  settingsWorkspaceId: string | null;
  focusDevUrl: boolean;
  isNewWorkspaceOpen: boolean;
  openWorkspaceSettings: (workspaceId: string, focusDevUrl?: boolean) => void;
  closeWorkspaceSettings: () => void;
  openNewWorkspace: () => void;
  closeNewWorkspace: () => void;
}

export const useDialogsStore = create<DialogsState>((set) => ({
  settingsWorkspaceId: null,
  focusDevUrl: false,
  isNewWorkspaceOpen: false,
  openWorkspaceSettings: (settingsWorkspaceId, focusDevUrl = false) => set({ settingsWorkspaceId, focusDevUrl }),
  closeWorkspaceSettings: () => set({ settingsWorkspaceId: null, focusDevUrl: false }),
  openNewWorkspace: () => set({ isNewWorkspaceOpen: true }),
  closeNewWorkspace: () => set({ isNewWorkspaceOpen: false }),
}));
