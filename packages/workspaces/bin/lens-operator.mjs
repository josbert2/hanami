#!/usr/bin/env node
// lens-operator: lets a Claude session that started with /operator run other Workspaces sessions, the way a lead hands
// out work: open sessions with a task, send follow-ups, wait for them and read what they answered. It only talks to
// the local Workspaces API (127.0.0.1:4360), the same one the app uses. Output is short JSON or plain text so the
// calling agent can read it.
const BASE = process.env.LENS_WORKSPACES_URL ?? "http://127.0.0.1:4360";
const POLL_MS = 3000;
const DEFAULT_WAIT_S = 540;
const REPLY_CHARS = 4000;

const [command, ...rest] = process.argv.slice(2);
const flags = {};
const args = [];
for (let index = 0; index < rest.length; index += 1) {
  const value = rest[index];
  if (value.startsWith("--")) {
    const key = value.slice(2);
    const next = rest[index + 1];
    if (next === undefined || next.startsWith("--")) flags[key] = true;
    else {
      flags[key] = next;
      index += 1;
    }
  } else args.push(value);
}

const api = async (path, init = {}) => {
  const response = await fetch(`${BASE}/api${path}`, { ...init, headers: { "content-type": "application/json", ...(init.headers ?? {}) } });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw Object.assign(new Error(body.error ?? `HTTP ${response.status}`), { status: response.status });
  return body;
};
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const out = (value) => console.log(typeof value === "string" ? value : JSON.stringify(value, null, 2));
const fail = (message) => {
  console.error(`Error: ${message}`);
  process.exit(1);
};

const findWorkspace = async (query) => {
  if (!query) fail("Falta el workspace (nombre o id). Usa: lens-operator workspaces");
  const workspaces = await api("/workspaces");
  const needle = query.toLowerCase();
  const match = workspaces.find((workspace) => workspace.id === query) ?? workspaces.find((workspace) => workspace.name.toLowerCase() === needle) ?? workspaces.find((workspace) => workspace.name.toLowerCase().startsWith(needle));
  if (!match) fail(`No encontré el workspace «${query}». Disponibles: ${workspaces.map((workspace) => workspace.name).join(", ")}`);
  return match;
};

const liveRuns = async () => (await api("/runs")).live ?? [];

// The last answers of a session (assistant text), newest last.
const lastReplies = async (workspaceId, sessionId, count = 1) => {
  const items = await api(`/workspaces/${workspaceId}/sessions/${sessionId}?limit=80`);
  return items
    .filter((item) => item.kind === "text" && item.role === "assistant" && item.text?.trim())
    .slice(-count)
    .map((item) => (item.text.length > REPLY_CHARS ? `${item.text.slice(0, REPLY_CHARS)}…` : item.text));
};

// Waits for a run (by run id or session id) to end, reporting when it asks for permission; then prints its answer.
const waitFor = async ({ workspaceId, runId, sessionId, timeoutS }) => {
  const deadline = Date.now() + timeoutS * 1000;
  let lastState = "";
  let resolvedSession = sessionId;
  while (Date.now() < deadline) {
    const runs = await liveRuns();
    const run = runs.find((candidate) => (runId && candidate.runId === runId) || (resolvedSession && candidate.sessionId === resolvedSession));
    if (run?.sessionId) resolvedSession = run.sessionId;
    if (!run) break;
    const state = run.state === "approval" ? "espera un permiso o una respuesta del usuario en Workspaces" : `trabajando: ${run.activity ?? ""}`;
    if (state !== lastState) console.error(`[${resolvedSession ?? runId}] ${state}`);
    lastState = state;
    await sleep(POLL_MS);
  }
  if (Date.now() >= deadline) return { done: false, sessionId: resolvedSession, note: `Sigue corriendo. Vuelve a esperar con: lens-operator wait ${resolvedSession ?? runId} --workspace ${workspaceId}` };
  if (!resolvedSession && runId) {
    const recent = (await api("/runs?since=0")).recent ?? [];
    resolvedSession = recent.find((entry) => entry.runId === runId)?.sessionId ?? null;
  }
  const replies = resolvedSession ? await lastReplies(workspaceId, resolvedSession, 1) : [];
  return { done: true, sessionId: resolvedSession, reply: replies.at(-1) ?? "(sin respuesta de texto)" };
};

// The new session's id appears once Claude starts; until then only the run id exists.
const sessionOfRun = async (runId) => {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const run = (await liveRuns()).find((candidate) => candidate.runId === runId);
    if (run?.sessionId) return run.sessionId;
    if (!run) break;
    await sleep(1000);
  }
  return null;
};

const HELP = `lens-operator: maneja sesiones de Lens Workspaces desde una sesión.

  lens-operator workspaces                         Lista los workspaces (id y nombre).
  lens-operator sessions <workspace>               Sesiones del workspace (más nuevas primero).
  lens-operator start <workspace> "<tarea>" [--model claude-opus-5-5] [--effort low|medium|high] [--wait]
                                                   Abre una sesión nueva con esa tarea. Imprime runId y sessionId.
  lens-operator send <workspace> <sessionId> "<mensaje>" [--wait]
                                                   Manda un mensaje a una sesión (si está trabajando, espera a que termine).
  lens-operator wait <runId|sessionId> --workspace <workspace> [--timeout ${DEFAULT_WAIT_S}]
                                                   Espera a que termine e imprime su última respuesta.
  lens-operator read <workspace> <sessionId> [--last 3]   Últimas respuestas de una sesión.
  lens-operator runs                               Corridas en vivo de todos los workspaces.
  lens-operator stop <runId>                       Detiene una corrida.

Workspace: nombre (o el comienzo) o id. Las sesiones nuevas corren con el acceso y modelo del workspace; si piden un
permiso, el usuario lo responde en Workspaces y «wait» lo avisa.`;

const run = async () => {
  if (!command || command === "help" || flags.help) return out(HELP);
  if (command === "workspaces") return out((await api("/workspaces")).filter((workspace) => !workspace.archived).map(({ id, name, path }) => ({ id, name, path })));
  if (command === "runs") return out((await liveRuns()).map(({ runId, workspaceId, sessionId, state, activity, title }) => ({ runId, workspaceId, sessionId, state, activity, title })));
  if (command === "sessions") {
    const workspace = await findWorkspace(args[0]);
    return out((await api(`/workspaces/${workspace.id}/sessions`)).slice(0, Number(flags.limit) || 20).map(({ sessionId, title, lastModified }) => ({ sessionId, title, lastModified: new Date(lastModified).toISOString() })));
  }
  if (command === "start") {
    const workspace = await findWorkspace(args[0]);
    const text = args.slice(1).join(" ").trim();
    if (!text) fail("Falta la tarea entre comillas");
    const started = await api(`/workspaces/${workspace.id}/messages`, { method: "POST", body: JSON.stringify({ text, sessionId: null, model: flags.model, effort: flags.effort }) });
    const sessionId = await sessionOfRun(started.runId);
    if (!flags.wait) return out({ workspace: workspace.name, runId: started.runId, sessionId });
    return out({ workspace: workspace.name, runId: started.runId, ...(await waitFor({ workspaceId: workspace.id, runId: started.runId, sessionId, timeoutS: Number(flags.timeout) || DEFAULT_WAIT_S })) });
  }
  if (command === "send") {
    const workspace = await findWorkspace(args[0]);
    const sessionId = args[1];
    const text = args.slice(2).join(" ").trim();
    if (!sessionId || !text) fail("Uso: lens-operator send <workspace> <sessionId> \"<mensaje>\"");
    if ((await liveRuns()).some((candidate) => candidate.sessionId === sessionId)) {
      console.error(`[${sessionId}] está trabajando; espero a que termine para mandar el mensaje`);
      const waited = await waitFor({ workspaceId: workspace.id, sessionId, timeoutS: Number(flags.timeout) || DEFAULT_WAIT_S });
      if (!waited.done) return out(waited);
    }
    const started = await api(`/workspaces/${workspace.id}/messages`, { method: "POST", body: JSON.stringify({ text, sessionId, model: flags.model, effort: flags.effort }) });
    if (!flags.wait) return out({ runId: started.runId, sessionId });
    return out({ runId: started.runId, ...(await waitFor({ workspaceId: workspace.id, runId: started.runId, sessionId, timeoutS: Number(flags.timeout) || DEFAULT_WAIT_S })) });
  }
  if (command === "wait") {
    const id = args[0];
    if (!id || !flags.workspace) fail("Uso: lens-operator wait <runId|sessionId> --workspace <workspace>");
    const workspace = await findWorkspace(String(flags.workspace));
    const runs = await liveRuns();
    const isRun = runs.some((candidate) => candidate.runId === id);
    return out(await waitFor({ workspaceId: workspace.id, runId: isRun ? id : null, sessionId: isRun ? null : id, timeoutS: Number(flags.timeout) || DEFAULT_WAIT_S }));
  }
  if (command === "read") {
    const workspace = await findWorkspace(args[0]);
    if (!args[1]) fail("Falta el sessionId");
    return out(await lastReplies(workspace.id, args[1], Number(flags.last) || 1));
  }
  if (command === "stop") {
    if (!args[0]) fail("Falta el runId");
    await api(`/runs/${args[0]}/stop`, { method: "POST" });
    return out({ stopped: args[0] });
  }
  fail(`Comando desconocido «${command}». Usa: lens-operator help`);
};

run().catch((error) => fail(error.message));
