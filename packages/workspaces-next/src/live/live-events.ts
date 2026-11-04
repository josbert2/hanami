import type { LiveEvent } from "@/api/types";
import { LIVE_EVENTS_PATH, LIVE_RECONNECT_MAX_MS, LIVE_RECONNECT_MIN_MS } from "@/constants";
import { log } from "@/utils/log";
import { useLiveConnectionStore } from "./live-connection-store";

interface LiveEventListener {
  (event: LiveEvent): void;
}

const ANY_EVENT = "*";
const listenersByType = new Map<string, Set<LiveEventListener>>();
let source: EventSource | null = null;
let reconnectDelayMs = LIVE_RECONNECT_MIN_MS;
let reconnectTimer = 0;
// The last event id seen: a new connection asks for what came after it (the server replays it instead of "hello").
let lastEventId = "";
// The server sends "hello" (the runs going on, pending permissions) once per connection. Whoever subscribes after it
// arrived (LiveCacheBridge mounts only once the sync status loads) still gets it: otherwise a run in progress looks
// like nothing is running until its next state change.
const REPLAYED_TYPES = new Set(["hello"]);
const lastByType = new Map<string, LiveEvent>();

// Run before any listener sees an event: the thread's text batcher uses it to land the text it is holding before a
// non-text event (a tool, a permission, the end of the turn), so nothing arrives out of order.
const beforeDispatch = new Set<LiveEventListener>();

const dispatch = (event: LiveEvent) => {
  if (REPLAYED_TYPES.has(event.type)) lastByType.set(event.type, event);
  for (const hook of beforeDispatch) hook(event);
  for (const listener of listenersByType.get(event.type) ?? []) listener(event);
  for (const listener of listenersByType.get(ANY_EVENT) ?? []) listener(event);
};

// A stream can die without closing (the PC slept, the tab sat in the background, the network changed): the page would
// think it's connected and freeze. The server pings every 20 s; nothing for LIVE_STALE_MS means it's gone, so it
// reconnects asking for what came after the last event (the server replays it).
const LIVE_STALE_MS = 50_000;
const LIVE_STALE_CHECK_MS = 10_000;
let lastHeardAt = Date.now();
const heard = () => {
  lastHeardAt = Date.now();
};
const reconnectIfStale = () => {
  if (!source || Date.now() - lastHeardAt < LIVE_STALE_MS) return;
  log("warn", "live", "la conexión quedó muda; reconecto", { silentMs: Date.now() - lastHeardAt });
  source.close();
  source = null;
  connect();
};
setInterval(reconnectIfStale, LIVE_STALE_CHECK_MS);
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible") reconnectIfStale();
});

// One EventSource for the whole app (the legacy UI keeps its own; the server serves both).
const connect = () => {
  heard();
  const { setStatus } = useLiveConnectionStore.getState();
  setStatus("connecting");
  source = new EventSource(lastEventId ? `${LIVE_EVENTS_PATH}?after=${encodeURIComponent(lastEventId)}` : LIVE_EVENTS_PATH);
  source.addEventListener("ping", heard);
  source.onopen = () => {
    heard();
    reconnectDelayMs = LIVE_RECONNECT_MIN_MS;
    log("info", "live", "conectado");
    setStatus("open");
  };
  source.onmessage = (message) => {
    heard();
    if (message.lastEventId) lastEventId = message.lastEventId;
    try {
      const event: LiveEvent = JSON.parse(message.data);
      if (event.type === "hello") log("info", "live", "hello", { runs: Array.isArray(event.runs) ? event.runs.length : 0 });
      dispatch(event);
    } catch (error) {
      log("warn", "live", "evento ilegible", { error: error instanceof Error ? error.message : String(error) });
    }
  };
  source.onerror = () => {
    if (source?.readyState !== EventSource.CLOSED) return setStatus("connecting");
    setStatus("closed");
    log("warn", "live", "conexión cerrada; reintento", { inMs: reconnectDelayMs });
    source = null;
    reconnectTimer = window.setTimeout(connect, reconnectDelayMs);
    reconnectDelayMs = Math.min(LIVE_RECONNECT_MAX_MS, reconnectDelayMs * 2);
  };
};

// "Reconectar" in the offline notice: drops the stream (or the pending retry, which may be up to
// LIVE_RECONNECT_MAX_MS away) and connects right now, asking for what came after the last event.
export const reconnectLiveNow = () => {
  window.clearTimeout(reconnectTimer);
  reconnectDelayMs = LIVE_RECONNECT_MIN_MS;
  source?.close();
  source = null;
  log("info", "live", "reconexión a mano");
  connect();
};

export const subscribeLiveEvent = (type: string, listener: LiveEventListener) => {
  const listeners = listenersByType.get(type) ?? new Set<LiveEventListener>();
  listeners.add(listener);
  listenersByType.set(type, listeners);
  if (!source) connect();
  const last = lastByType.get(type);
  if (last) queueMicrotask(() => {
    if (listeners.has(listener)) listener(last);
  });
  return () => {
    listeners.delete(listener);
  };
};

export const onBeforeLiveEvent = (hook: LiveEventListener) => {
  beforeDispatch.add(hook);
  return () => {
    beforeDispatch.delete(hook);
  };
};

export const LIVE_ANY_EVENT = ANY_EVENT;
