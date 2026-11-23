// Doop: the design canvas where agents design with you (packages/doop, lens-doop.service).
// You mint an agent key in Doop (dpk_…) and Workspaces keeps it encrypted with the credentials key;
// every run of a workspace gets Doop's MCP with that key. Doop can revoke it from its settings.
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { decryptSecret, encryptSecret } from "./credentials.mjs";

const CONFIG_DIRECTORY = join(homedir(), ".config", "react-scan-lens");
const FILE = join(CONFIG_DIRECTORY, "doop.json");
// the API and the MCP; the canvas people open is the web app on DOOP_WEB_URL
export const DOOP_DEFAULT_URL = "http://127.0.0.1:4400";
export const DOOP_WEB_URL = "http://localhost:4300";
const TIMEOUT_MS = 5000;

const readConnection = () => {
  try {
    return JSON.parse(readFileSync(FILE, "utf8"));
  } catch {
    return null;
  }
};
const writeConnection = (connection) => {
  mkdirSync(CONFIG_DIRECTORY, { recursive: true });
  writeFileSync(`${FILE}.tmp`, JSON.stringify(connection, null, 2), { mode: 0o600 });
  renameSync(`${FILE}.tmp`, FILE);
};

const normalizeUrl = (value) => {
  let url;
  try {
    url = new URL(String(value ?? "").trim() || DOOP_DEFAULT_URL);
  } catch {
    throw new Error("Esa URL no es válida. Ejemplo: http://127.0.0.1:4400");
  }
  if (!/^https?:$/.test(url.protocol)) throw new Error("La URL tiene que empezar con http:// o https://");
  return url.origin;
};

/** one MCP request to Doop: initialize to check the key, or a tool call */
const mcp = async (url, key, body) => {
  let response;
  try {
    response = await fetch(`${url}/mcp`, {
      method: "POST",
      headers: { authorization: `Bearer ${key}`, "content-type": "application/json", accept: "application/json, text/event-stream" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, ...body }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch {
    throw Object.assign(new Error(`Doop no responde en ${url}. ¿Está levantado? (systemctl --user status lens-doop)`), { unreachable: true });
  }
  if (response.status === 401) throw Object.assign(new Error("Doop no reconoce esa key: puede que la hayan revocado."), { status: 401 });
  if (!response.ok) throw Object.assign(new Error(`Doop respondió ${response.status}`), { status: response.status });
  // Streamable HTTP may answer as an SSE frame
  const text = await response.text();
  const json = text.trim().startsWith("{") ? text : (text.match(/^data: (.+)$/m)?.[1] ?? "{}");
  return JSON.parse(json);
};
const initialize = (url, key) => mcp(url, key, { method: "initialize", params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "Workspaces", version: "1" } } });

/** The key, for whoever talks to Doop on the user's behalf. */
export const doopConnection = () => {
  const connection = readConnection();
  const key = connection?.key && decryptSecret(connection.key);
  return key ? { url: connection.url, key } : null;
};

// a local Doop draws its canvas on the web app's port; doop.design serves both on the same address
const webUrlFor = (url) => (/^https?:\/\/(127\.0\.0\.1|localhost)(:|$)/.test(url ?? "") ? DOOP_WEB_URL : url);

/** What Ajustes shows: connected or not, and whether Doop answers right now. */
export const doopStatus = async () => {
  const connection = readConnection();
  if (!connection) return { connected: false, url: DOOP_DEFAULT_URL, webUrl: DOOP_WEB_URL };
  const base = { connected: true, url: connection.url, webUrl: webUrlFor(connection.url), keyStart: connection.keyStart, connectedAt: connection.connectedAt };
  const key = decryptSecret(connection.key);
  if (!key) return { ...base, error: "No pude leer la key guardada. Desconecta y vuelve a conectar." };
  try {
    await initialize(connection.url, key);
    return { ...base, reachable: true };
  } catch (error) {
    if (error.status === 401) return { ...base, revoked: true, error: "La key ya no sirve: la revocaron en Doop. Crea otra y vuelve a conectar." };
    return { ...base, reachable: false, error: error.message };
  }
};

/** The user's canvases in Doop (list_canvases), for the bottom bar's count. */
export const doopCanvases = async () => {
  const connection = doopConnection();
  if (!connection) return { connected: false, canvases: [] };
  const reply = await mcp(connection.url, connection.key, { method: "tools/call", params: { name: "list_canvases", arguments: {} } });
  let canvases = [];
  try {
    canvases = JSON.parse(reply.result?.content?.[0]?.text ?? "[]");
  } catch {}
  return { connected: true, webUrl: webUrlFor(connection.url), canvases: Array.isArray(canvases) ? canvases.map(({ id, name, frameCount }) => ({ id, name, frameCount })) : [] };
};

/** checks the key against Doop's MCP and keeps it */
export const connectDoop = async ({ url, key }) => {
  const origin = normalizeUrl(url);
  const plain = String(key ?? "").trim();
  if (!/^dpk_[\w-]{20,}$/.test(plain)) throw new Error("Pega la agent key completa que te dio Doop (empieza con dpk_).");
  await initialize(origin, plain);
  writeConnection({ url: origin, key: encryptSecret(plain), keyStart: plain.slice(0, 8), connectedAt: new Date().toISOString() });
  return doopStatus();
};

/** forgets the key here; it stays valid in Doop until you revoke it there */
export const disconnectDoop = async () => {
  const connection = readConnection();
  if (existsSync(FILE)) rmSync(FILE);
  return { connected: false, url: connection?.url ?? DOOP_DEFAULT_URL, webUrl: DOOP_WEB_URL };
};

/** Doop's MCP for a session of this workspace. Null if not connected or switched off for this workspace. */
export const doopMcp = (workspace) => {
  const connection = doopConnection();
  if (!connection || workspace.doop?.on === false) return null;
  return { type: "http", url: `${connection.url}/mcp`, headers: { authorization: `Bearer ${connection.key}` } };
};

export const doopRules = (workspace) => `Doop: tienes un lienzo de diseño compartido con el usuario, con las herramientas del servidor "doop" (se abre en ${DOOP_WEB_URL}).
- Úsalo cuando pida diseñar algo visual en Doop o "en el lienzo" (pantallas, landings, banners, variantes) o cuando un comentario del lienzo te lo pida. Si el pedido usa la skill /mockup, sigue esa skill.
- El lienzo de este workspace se llama «${workspace.name}»: búscalo con list_canvases y, si no existe, créalo con create_canvas. La primera vez en la sesión lee get_guide.
- Diseña en frames con HTML real (create_frame, append_frame_html, edit_frame_html) y revisa cada uno con get_frame_screenshot antes de darlo por bueno. Usa set_status para que se vea en qué estás.
- Los comentarios del lienzo son pedidos: léelos con get_comments, respóndelos con reply_to_comment y resuélvelos al terminar.
- Al terminar, pasa el link del lienzo (${DOOP_WEB_URL}/c/<id>) en una línea.`;
