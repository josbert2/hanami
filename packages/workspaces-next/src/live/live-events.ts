import type { LiveEvent } from "@/api/types";
import { LIVE_EVENTS_PATH, LIVE_RECONNECT_MAX_MS, LIVE_RECONNECT_MIN_MS } from "@/constants";
import { useLiveConnectionStore } from "./live-connection-store";

interface LiveEventListener {
  (event: LiveEvent): void;
}

const ANY_EVENT = "*";
const listenersByType = new Map<string, Set<LiveEventListener>>();
let source: EventSource | null = null;
let reconnectDelayMs = LIVE_RECONNECT_MIN_MS;

const dispatch = (event: LiveEvent) => {
  for (const listener of listenersByType.get(event.type) ?? []) listener(event);
  for (const listener of listenersByType.get(ANY_EVENT) ?? []) listener(event);
};

// One EventSource for the whole app (the legacy UI keeps its own; the server serves both).
const connect = () => {
  const { setStatus } = useLiveConnectionStore.getState();
  setStatus("connecting");
  source = new EventSource(LIVE_EVENTS_PATH);
  source.onopen = () => {
    reconnectDelayMs = LIVE_RECONNECT_MIN_MS;
    setStatus("open");
  };
  source.onmessage = (message) => {
    try {
      dispatch(JSON.parse(message.data));
    } catch {}
  };
  source.onerror = () => {
    if (source?.readyState !== EventSource.CLOSED) return setStatus("connecting");
    setStatus("closed");
    source = null;
    setTimeout(connect, reconnectDelayMs);
    reconnectDelayMs = Math.min(LIVE_RECONNECT_MAX_MS, reconnectDelayMs * 2);
  };
};

export const subscribeLiveEvent = (type: string, listener: LiveEventListener) => {
  const listeners = listenersByType.get(type) ?? new Set<LiveEventListener>();
  listeners.add(listener);
  listenersByType.set(type, listeners);
  if (!source) connect();
  return () => {
    listeners.delete(listener);
  };
};

export const LIVE_ANY_EVENT = ANY_EVENT;
