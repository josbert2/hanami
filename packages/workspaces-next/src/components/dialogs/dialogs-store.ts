import { create } from "zustand";

export interface MemorySession {
  workspaceId: string;
  sessionId: string;
}

interface DialogsState {
  settingsWorkspaceId: string | null;
  focusDevUrl: boolean;
  isNewWorkspaceOpen: boolean;
  memorySession: MemorySession | null;
  agentEditorWorkspaceId: string | null;
  openWorkspaceSettings: (workspaceId: string, focusDevUrl?: boolean) => void;
  closeWorkspaceSettings: () => void;
  openNewWorkspace: () => void;
  closeNewWorkspace: () => void;
  openMemory: (memorySession: MemorySession) => void;
  closeMemory: () => void;
  openAgentEditor: (workspaceId: string) => void;
  closeAgentEditor: () => void;
}

export const useDialogsStore = create<DialogsState>((set) => ({
  settingsWorkspaceId: null,
  focusDevUrl: false,
  isNewWorkspaceOpen: false,
  memorySession: null,
  agentEditorWorkspaceId: null,
  openWorkspaceSettings: (settingsWorkspaceId, focusDevUrl = false) => set({ settingsWorkspaceId, focusDevUrl }),
  closeWorkspaceSettings: () => set({ settingsWorkspaceId: null, focusDevUrl: false }),
  openNewWorkspace: () => set({ isNewWorkspaceOpen: true }),
  closeNewWorkspace: () => set({ isNewWorkspaceOpen: false }),
  openMemory: (memorySession) => set({ memorySession }),
  closeMemory: () => set({ memorySession: null }),
  openAgentEditor: (agentEditorWorkspaceId) => set({ agentEditorWorkspaceId }),
  closeAgentEditor: () => set({ agentEditorWorkspaceId: null }),
}));
