import { create } from "zustand";

export interface LensConnection {
  workspaceId: string;
  origin: string;
}

interface LensConnectionsState {
  connections: LensConnection[];
  setConnections: (connections: LensConnection[]) => void;
}

// Pages with the Lens toolbar open, per workspace (from the server's "hello" and "lens" events).
export const useLensConnectionsStore = create<LensConnectionsState>((set) => ({
  connections: [],
  setConnections: (connections) => set({ connections }),
}));
