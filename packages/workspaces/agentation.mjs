// Agentation bridge: every workspace shows up as a destination in react-scan's "Enviar a" list, and when
// annotations are sent to it while it is idle, it wakes its last session. The delivery itself stays with the
// agentation-presence hook (~/.local/bin/agentation-presence.mjs): on UserPromptSubmit it claims the pending
// annotations and injects them as context, and on PostToolUse it hands them to a session that is already working.
// So this bridge only keeps presence alive and nudges idle workspaces; it never claims anything itself.

import { execFile, spawn } from "node:child_process";
import { mkdirSync, openSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { basename, join } from "node:path";

const ENDPOINT = process.env.AGENTATION_ENDPOINT ?? "http://localhost:4747";
const REQUEST_TIMEOUT_MS = 1500;
const POLL_MS = 3000;
const PRESENCE_EVERY_MS = 30_000;
const AGENT_URL_PREFIX = "claude-agent://";
const PRESENCE_COMMENT = "__presence__";
const NAMES_FILE = join(homedir(), ".config", "agentation", "nombres.json");
const SESSIONS_FILE = join(homedir(), ".cache", "agentation", "sesiones.json");
const PRESENCE_SCRIPT = join(homedir(), ".local", "bin", "agentation-presence.mjs");
const PREVIEW_TIMEOUT_MS = 10_000;

// Si el servidor local de Agentation no responde, Workspaces lo levanta solo (desacoplado, así sobrevive a un
// reinicio del backend) en vez de dejar a Lens diciendo «No me puedo conectar». Un intento por minuto como mucho;
// con un AGENTATION_ENDPOINT remoto no se toca nada.
const SERVER_RETRY_MS = 60_000;
const SERVER_LOG = join(homedir(), ".cache", "agentation", "server.log");
let lastServerStartAt = 0;
const ensureLocalServer = () => {
  const { hostname, port } = new URL(ENDPOINT);
  if (!["localhost", "127.0.0.1"].includes(hostname) || Date.now() - lastServerStartAt < SERVER_RETRY_MS) return;
  lastServerStartAt = Date.now();
  try {
    mkdirSync(join(homedir(), ".cache", "agentation"), { recursive: true });
    const log = openSync(SERVER_LOG, "a");
    // Desde la 1.3 el servidor solo acepta páginas de localhost; Lens se inyecta en cualquier sitio, así que se abre a
    // todos los orígenes (sigue escuchando solo en loopback).
    const env = { ...process.env, AGENTATION_CORS_ORIGINS: process.env.AGENTATION_CORS_ORIGINS ?? "*" };
    const child = spawn("npx", ["-y", "agentation-mcp", "server", "--port", port || "4747"], { detached: true, stdio: ["ignore", log, log], env });
    child.on("error", () => {});
    child.unref();
  } catch {
    // Sin npx o sin red: Lens sigue mostrando su aviso y se reintenta en un minuto.
  }
};

export const WAKE_PROMPT = "Llegaron anotaciones de Agentation para este workspace. Resuélvelas.";

const readJsonFile = (filePath) => {
  try {
    return JSON.parse(readFileSync(filePath, "utf8"));
  } catch {
    return {};
  }
};

const normalizePath = (configuredPath) =>
  configuredPath.replace(/^~(?=\/|$)/, homedir()).replace(/\/+$/, "");

// Same order the hook uses, so the name we advertise is the one the session will claim with.
export const agentNameFor = (workspace) => {
  const rememberedName = workspace.lastSessionId && readJsonFile(SESSIONS_FILE)[workspace.lastSessionId]?.nombre;
  if (rememberedName) return rememberedName;
  const [bestMatch] = Object.entries(readJsonFile(NAMES_FILE))
    .map(([configuredPath, configuredName]) => [normalizePath(configuredPath), configuredName])
    .filter(([configuredPath]) => workspace.path === configuredPath || workspace.path.startsWith(`${configuredPath}/`))
    .sort(([first], [second]) => second.length - first.length);
  return bestMatch?.[1] ?? basename(workspace.path);
};

const request = async (path, init = {}) => {
  const response = await fetch(`${ENDPOINT}${path}`, {
    ...init,
    headers: { "Content-Type": "application/json", ...init.headers },
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`Agentation ${response.status} en ${path}`);
  return response.json();
};

const touchPresence = async (agentName, sessionId) => {
  const agentUrl = `${AGENT_URL_PREFIX}${agentName}`;
  const sessions = await request("/sessions");
  const agentSession =
    sessions.find((session) => session.url === agentUrl) ??
    (await request("/sessions", { method: "POST", body: JSON.stringify({ url: agentUrl }) }));
  const detail = await request(`/sessions/${agentSession.id}`);
  const presence = (detail.annotations ?? []).find((annotation) => annotation.comment === PRESENCE_COMMENT);
  const attributes = { latido: new Date().toISOString(), sesionClaude: sessionId ?? "" };
  if (presence) {
    await request(`/annotations/${presence.id}`, {
      method: "PATCH",
      body: JSON.stringify({ attributes: { ...presence.attributes, ...attributes } }),
    });
    return;
  }
  await request(`/sessions/${agentSession.id}/annotations`, {
    method: "POST",
    body: JSON.stringify({
      comment: PRESENCE_COMMENT,
      element: "presence",
      elementPath: "agent",
      x: 0,
      y: 0,
      timestamp: Date.now(),
      attributes,
    }),
  });
};

// A team agent shows up in "Enviar a" as «<workspace> · Agente N»; what is sent there goes to that agent only.
export const teamAgentNameFor = (workspace, number) => `${agentNameFor(workspace)} · Agente ${number}`;

// The same text a session gets for this annotation (kit, thread, capture…), built by the hook itself.
const requestTextOf = (annotation, agentName) =>
  new Promise((resolveText) => {
    execFile("node", [PRESENCE_SCRIPT, "vista-pedido", annotation.id, "--destino", agentName], { timeout: PREVIEW_TIMEOUT_MS }, (error, stdout) => {
      resolveText(!error && stdout.trim() ? stdout.trim() : `Anotación de Agentation (id ${annotation.id}) en ${annotation.url ?? "?"}, elemento ${annotation.elementPath ?? annotation.element ?? "?"}:\n${annotation.comment ?? ""}`);
    });
  });

const claim = async (annotation, agentName) => {
  await request(`/annotations/${annotation.id}`, {
    method: "PATCH",
    body: JSON.stringify({ attributes: { ...annotation.attributes, tomadoPor: agentName, estado: "trabajando" } }),
  });
  const claimed = await request(`/annotations/${annotation.id}`);
  return claimed.attributes?.tomadoPor === agentName;
};

// «Sesión temporal» in Lens's «Extraer feature»: the request gets its own throwaway workspace (routeEmulation). No
// session claims this destination by itself, so it waits here for the bridge instead of racing the first free one.
const TEMPORARY_SESSION = "~temporal";
const isUnroutedEmulation = (annotation) =>
  annotation.comment !== PRESENCE_COMMENT &&
  annotation.attributes?.destino === TEMPORARY_SESSION &&
  !annotation.attributes?.tomadoPor;

// A reply in the thread stamps respuestaEnHilo, so it counts as a new nudge and the conversation can go on.
const nudgeKeyOf = (annotation) => `${annotation.id}:${annotation.attributes?.respuestaEnHilo ?? ""}`;

const isWaitingFor = (agentName) => (annotation) =>
  annotation.comment !== PRESENCE_COMMENT &&
  annotation.attributes?.destino === agentName &&
  !annotation.attributes?.tomadoPor;

/**
 * @param {{
 *   readWorkspaces: () => any[],
 *   isBusy: (workspaceId: string) => boolean,
 *   wake: (workspace: any) => void,
 *   routeEmulation: (annotation: any) => any,
 *   teamAgents: () => { name: string, sessionId: string | null, deliver: (text: string) => void }[],
 *   onStatus: (status: { connected: boolean, pending: Record<string, number> }) => void,
 * }} hooks
 */
export const startAgentationBridge = ({ readWorkspaces, isBusy, wake, routeEmulation, teamAgents, onStatus }) => {
  let lastPresenceAt = 0;
  let lastStatusKey = "";
  // Each annotation wakes a workspace once: if the hook can't claim it, we must not keep starting paid runs.
  const nudgedIds = new Set();
  const status = { connected: false, pending: {} };

  const publish = (connected, pending) => {
    status.connected = connected;
    status.pending = pending;
    const statusKey = JSON.stringify(status);
    if (statusKey === lastStatusKey) return;
    lastStatusKey = statusKey;
    onStatus({ ...status });
  };

  const tick = async () => {
    let workspaces = readWorkspaces();
    try {
      if (Date.now() - lastPresenceAt >= PRESENCE_EVERY_MS) {
        await Promise.all([...workspaces.map((workspace) => touchPresence(agentNameFor(workspace), workspace.lastSessionId)), ...teamAgents().map((agent) => touchPresence(agent.name, agent.sessionId))]);
        lastPresenceAt = Date.now();
      }
      const { annotations = [] } = await request("/pending");
      const unrouted = annotations.filter(isUnroutedEmulation);
      for (const annotation of unrouted) {
        const workspace = routeEmulation(annotation);
        annotation.attributes = { ...annotation.attributes, destino: agentNameFor(workspace), emular: workspace.id };
        await request(`/annotations/${annotation.id}`, { method: "PATCH", body: JSON.stringify({ attributes: annotation.attributes }) });
      }
      if (unrouted.length) workspaces = readWorkspaces();
      const pending = {};
      for (const workspace of workspaces) {
        const waiting = annotations.filter(isWaitingFor(agentNameFor(workspace)));
        if (!waiting.length) continue;
        pending[workspace.id] = waiting.length;
        const fresh = waiting.filter((annotation) => !nudgedIds.has(nudgeKeyOf(annotation)));
        if (!fresh.length || isBusy(workspace.id)) continue;
        for (const annotation of fresh) nudgedIds.add(nudgeKeyOf(annotation));
        wake(workspace);
      }
      // Unlike a workspace (whose session claims through the hook), a team agent gets its annotations from here:
      // claimed, turned into the request text and handed over (steered in if it's working, queued if it's free).
      for (const agent of teamAgents()) {
        for (const annotation of annotations.filter(isWaitingFor(agent.name))) {
          if (await claim(annotation, agent.name)) agent.deliver(await requestTextOf(annotation, agent.name));
        }
      }
      publish(true, pending);
    } catch {
      lastPresenceAt = 0;
      publish(false, {});
      ensureLocalServer();
    }
  };

  const loop = async () => {
    await tick();
    setTimeout(loop, POLL_MS);
  };
  loop();
  return { status: () => ({ ...status }) };
};
