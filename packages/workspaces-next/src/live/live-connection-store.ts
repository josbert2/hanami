import { create } from "zustand";

interface LiveConnectionState {
  status: "connecting" | "open" | "closed";
  setStatus: (status: LiveConnectionState["status"]) => void;
}

export const useLiveConnectionStore = create<LiveConnectionState>((set) => ({
  status: "connecting",
  setStatus: (status) => set({ status }),
}));
