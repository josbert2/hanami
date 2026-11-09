// The phone app through the account: while Lens Sync is signed in, this PC keeps a connection open to the Lens Sync
// relay (lens-sync/relay.mjs). Phones of the same account ask through it for what the LAN phone server allows
// (the same allowlist), and while at least one phone listens, this PC's live events go up to them. Nothing has to
// reach this PC from outside: every connection starts here.

const RETRY_MIN_MS = 2_000;
const RETRY_MAX_MS = 60_000;
const SIGNED_OUT_POLL_MS = 30_000;
const EVENTS_FLUSH_MS = 250;
const EVENTS_BATCH_MAX = 200;

const waitFor = (milliseconds, signal) =>
  new Promise((resolveWait) => {
    const timer = setTimeout(resolveWait, milliseconds);
    signal?.addEventListener("abort", () => {
      clearTimeout(timer);
      resolveWait();
    }, { once: true });
  });

// Server-sent events from a fetch body: every "data:" payload that isn't a named event (pings are).
const readEvents = async function* (body) {
  const decoder = new TextDecoder();
  let buffered = "";
  for await (const chunk of body) {
    buffered += decoder.decode(chunk, { stream: true });
    let boundary = buffered.indexOf("\n\n");
    while (boundary !== -1) {
      const block = buffered.slice(0, boundary);
      buffered = buffered.slice(boundary + 2);
      boundary = buffered.indexOf("\n\n");
      const lines = block.split("\n");
      if (lines.some((line) => line.startsWith("event:"))) continue;
      const data = lines.filter((line) => line.startsWith("data:")).map((line) => line.slice(5).trimStart()).join("\n");
      if (!data) continue;
      try {
        yield JSON.parse(data);
      } catch {}
    }
  }
};

export const createPhoneRelay = ({ session, localPort, isAllowed, log = () => {} }) => {
  let stopController = null;
  let localEventsController = null;
  let pendingEvents = [];
  let flushTimer = null;
  let connectedSession = null;
  let status = { connected: false, phones: 0 };

  const relayUrl = (path) => `${connectedSession.url}/v1/live${path}`;
  const relayHeaders = () => ({ Authorization: `Bearer ${connectedSession.token}`, "Content-Type": "application/json" });

  const flushEvents = async () => {
    flushTimer = null;
    if (!pendingEvents.length || !connectedSession) return;
    const batch = pendingEvents.splice(0, EVENTS_BATCH_MAX);
    try {
      await fetch(relayUrl("/pc/events"), { method: "POST", headers: relayHeaders(), body: JSON.stringify({ events: batch }) });
    } catch {}
    if (pendingEvents.length) flushTimer = setTimeout(flushEvents, EVENTS_FLUSH_MS);
  };
  const queueEvent = (event) => {
    pendingEvents.push(event);
    flushTimer ??= setTimeout(flushEvents, EVENTS_FLUSH_MS);
  };

  // Only while a phone listens: otherwise every token of every run would go up for nobody.
  const followLocalEvents = async () => {
    if (localEventsController) return;
    const controller = new AbortController();
    localEventsController = controller;
    while (!controller.signal.aborted) {
      try {
        const response = await fetch(`http://127.0.0.1:${localPort}/api/events`, { signal: controller.signal });
        for await (const event of readEvents(response.body)) queueEvent(event);
      } catch {}
      await waitFor(RETRY_MIN_MS, controller.signal);
    }
  };
  const stopLocalEvents = () => {
    localEventsController?.abort();
    localEventsController = null;
    pendingEvents = [];
  };

  const answerCall = async (call) => {
    const path = String(call.path ?? "");
    const pathname = path.split("?")[0];
    let reply;
    if (!isAllowed(call.method, pathname)) {
      reply = { status: 403, contentType: "application/json", body: Buffer.from(JSON.stringify({ error: "Eso no se puede hacer desde el teléfono." })).toString("base64") };
    } else {
      try {
        const response = await fetch(`http://127.0.0.1:${localPort}${path}`, {
          method: call.method,
          headers: call.body ? { "Content-Type": "application/json" } : {},
          body: call.body ?? undefined,
        });
        reply = { status: response.status, contentType: response.headers.get("content-type") ?? "", body: Buffer.from(await response.arrayBuffer()).toString("base64") };
      } catch (error) {
        reply = { status: 502, contentType: "application/json", body: Buffer.from(JSON.stringify({ error: error.message })).toString("base64") };
      }
    }
    try {
      await fetch(relayUrl("/pc/reply"), { method: "POST", headers: relayHeaders(), body: JSON.stringify({ id: call.id, ...reply }) });
    } catch {}
  };

  const run = async (signal) => {
    let retryMs = RETRY_MIN_MS;
    while (!signal.aborted) {
      connectedSession = session();
      if (!connectedSession) {
        await waitFor(SIGNED_OUT_POLL_MS, signal);
        continue;
      }
      try {
        const response = await fetch(relayUrl("/pc"), { headers: { Authorization: `Bearer ${connectedSession.token}`, Accept: "text/event-stream" }, signal });
        // A Lens Sync without the relay (404) or a closed session (401): try again much later, quietly.
        if (!response.ok) throw Object.assign(new Error(`relay ${response.status}`), { status: response.status });
        status = { connected: true, phones: 0 };
        retryMs = RETRY_MIN_MS;
        for await (const message of readEvents(response.body)) {
          if (message.type === "phones") {
            status = { connected: true, phones: Number(message.count) || 0 };
            if (status.phones > 0) void followLocalEvents();
            else stopLocalEvents();
          } else if (message.type === "call") {
            void answerCall(message);
          }
        }
      } catch (error) {
        if (signal.aborted) break;
        if (error.status) retryMs = RETRY_MAX_MS;
        else log(`[teléfono por cuenta] sin conexión con el relay: ${error.message}`);
      }
      status = { connected: false, phones: 0 };
      stopLocalEvents();
      await waitFor(retryMs, signal);
      retryMs = Math.min(retryMs * 2, RETRY_MAX_MS);
    }
  };

  const start = () => {
    if (stopController) return;
    stopController = new AbortController();
    void run(stopController.signal);
  };
  const stop = () => {
    stopController?.abort();
    stopController = null;
    stopLocalEvents();
    clearTimeout(flushTimer);
    flushTimer = null;
  };
  // After signing in or out of Lens Sync: drop the current connection and start over with the new session.
  const restart = () => {
    stop();
    start();
  };

  return { start, stop, restart, status: () => status };
};
