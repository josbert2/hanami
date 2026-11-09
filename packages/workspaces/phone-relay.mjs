// The phone app through the account: while Lens Sync is signed in, this PC keeps a connection open to the Lens Sync
// relay (lens-sync/relay.mjs). Phones of the same account ask through it for what the LAN phone server allows
// (the same allowlist), and while at least one phone listens, this PC's live events go up to them. With no phone
// listening but push notifications on for the account, only a summary goes up (runs, permissions and throttled
// progress) so Lens Sync can notify. Nothing has to reach this PC from outside: every connection starts here.

const RETRY_MIN_MS = 2_000;
const RETRY_MAX_MS = 60_000;
const SIGNED_OUT_POLL_MS = 30_000;
const EVENTS_FLUSH_MS = 250;
const EVENTS_BATCH_MAX = 200;
const SUMMARY_TYPES = new Set(["run", "permission", "permission-resolved", "progress"]);
const SUMMARY_PROGRESS_MS = 15_000;
const NAMES_REFRESH_MS = 60_000;
const NAMES_MISS_RETRY_MS = 5_000;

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
  let status = { connected: false, phones: 0, push: false };
  // "full" (a phone listens: everything), "summary" (only push: see SUMMARY_TYPES) or null (nothing goes up).
  let mode = null;
  const lastProgressByRun = new Map();

  // Events carry workspace ids; phones and notifications want names too.
  const workspaceNames = new Map();
  let namesFetchedAt = 0;
  let namesLoading = null;
  const refreshNames = () => {
    namesLoading ??= (async () => {
      try {
        const response = await fetch(`http://127.0.0.1:${localPort}/api/workspaces`);
        const body = await response.json();
        const list = Array.isArray(body) ? body : Array.isArray(body?.workspaces) ? body.workspaces : [];
        for (const workspace of list) if (workspace?.id) workspaceNames.set(workspace.id, String(workspace.name ?? workspace.id));
      } catch {}
      namesFetchedAt = Date.now();
      namesLoading = null;
    })();
    return namesLoading;
  };
  const nameFor = async (workspaceId) => {
    if (!workspaceId) return undefined;
    const stale = Date.now() - namesFetchedAt;
    if (!workspaceNames.has(workspaceId) && stale > NAMES_MISS_RETRY_MS) await refreshNames();
    else if (stale > NAMES_REFRESH_MS) void refreshNames();
    return workspaceNames.get(workspaceId);
  };
  const withName = async (item) => {
    if (!item?.workspaceId) return item;
    const workspaceName = await nameFor(item.workspaceId);
    return workspaceName ? { ...item, workspaceName } : item;
  };
  const addWorkspaceNames = async (event) => {
    if (event.type === "workspaces") void refreshNames();
    if (event.run) return { ...event, run: await withName(event.run) };
    if (event.permission) return { ...event, permission: await withName(event.permission) };
    if (event.type === "hello") {
      return {
        ...event,
        ...(Array.isArray(event.runs) ? { runs: await Promise.all(event.runs.map(withName)) } : {}),
        ...(Array.isArray(event.permissions) ? { permissions: await Promise.all(event.permissions.map(withName)) } : {}),
      };
    }
    return event;
  };

  // In summary mode only what notifications need, and progress at most every 15 s per run.
  const isWanted = (event) => {
    if (mode === "full") return true;
    if (mode !== "summary" || !SUMMARY_TYPES.has(event?.type)) return false;
    if (event.type !== "progress") return true;
    const last = lastProgressByRun.get(event.runId) ?? 0;
    if (Date.now() - last < SUMMARY_PROGRESS_MS) return false;
    lastProgressByRun.set(event.runId, Date.now());
    if (lastProgressByRun.size > 200) lastProgressByRun.delete(lastProgressByRun.keys().next().value);
    return true;
  };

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

  // Only while a phone listens (or, summarized, for push): otherwise every token of every run would go up for nobody.
  const followLocalEvents = async () => {
    if (localEventsController) return;
    const controller = new AbortController();
    localEventsController = controller;
    while (!controller.signal.aborted) {
      try {
        const response = await fetch(`http://127.0.0.1:${localPort}/api/events`, { signal: controller.signal });
        for await (const event of readEvents(response.body)) {
          if (!isWanted(event)) continue;
          const named = await addWorkspaceNames(event);
          if (!controller.signal.aborted) queueEvent(named);
        }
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
        status = { connected: true, phones: 0, push: false };
        retryMs = RETRY_MIN_MS;
        for await (const message of readEvents(response.body)) {
          if (message.type === "phones") {
            status = { connected: true, phones: Number(message.count) || 0, push: message.push === true };
            const nextMode = status.phones > 0 ? "full" : status.push ? "summary" : null;
            // Going from summary to full starts over, so the phone gets the local "hello" with everything under way.
            if (mode === "summary" && nextMode === "full") stopLocalEvents();
            mode = nextMode;
            if (mode) void followLocalEvents();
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
      status = { connected: false, phones: 0, push: false };
      mode = null;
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
    mode = null;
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
