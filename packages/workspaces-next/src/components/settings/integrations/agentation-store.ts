import { create } from "zustand";
import { subscribeLiveEvent } from "@/live/live-events";

interface AgentationState {
  isConnected: boolean;
}

export const useAgentationStore = create<AgentationState>(() => ({ isConnected: false }));

const isConnectedIn = (status: unknown) => typeof status === "object" && status !== null && "connected" in status && status.connected === true;

// The server only tells Agentation's status in "hello" (on connect) and "agentation" (when it changes), so this listens
// from load instead of from when Ajustes mounts — by then the hello is gone.
subscribeLiveEvent("hello", (event) => useAgentationStore.setState({ isConnected: isConnectedIn(event.agentation) }));
subscribeLiveEvent("agentation", (event) => useAgentationStore.setState({ isConnected: isConnectedIn(event) }));
