import { create } from "zustand";
import { subscribeLiveEvent } from "@/live/live-events";

interface AgentationState {
  isConnected: boolean;
  /** Annotations waiting, by workspace id. */
  pending: Record<string, number>;
}

export const useAgentationStore = create<AgentationState>(() => ({ isConnected: false, pending: {} }));

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null;

const toState = (status: unknown): AgentationState => {
  if (!isRecord(status)) return { isConnected: false, pending: {} };
  const pending = isRecord(status.pending) ? Object.fromEntries(Object.entries(status.pending).filter((entry): entry is [string, number] => typeof entry[1] === "number")) : {};
  return { isConnected: status.connected === true, pending };
};

// The server only tells Agentation's status in "hello" (on connect) and "agentation" (when it changes), so this listens
// from load instead of from when Ajustes mounts — by then the hello is gone.
subscribeLiveEvent("hello", (event) => useAgentationStore.setState(toState(event.agentation)));
subscribeLiveEvent("agentation", (event) => useAgentationStore.setState(toState(event)));
