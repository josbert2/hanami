import { create } from "zustand";

// The project whose graph is open (from the workspace's menu «Ver grafo del proyecto»); none = the current one.
// Apart from the view so the sidebar can open it without loading the view.
export const useGrafoStore = create<{ workspaceId: string | null; open: (workspaceId: string) => void }>((set) => ({
  workspaceId: null,
  open: (workspaceId) => set({ workspaceId }),
}));
