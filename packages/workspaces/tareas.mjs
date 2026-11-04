// Tareas: your own task manager (projects, tasks, notes, its RAG), the brain behind the workspaces.
// Workspaces connects once with the email and password of your Tareas account and gets its own token;
// the password is not kept, and the token is encrypted with the credentials key. Tareas lists it in
// Ajustes → Apps conectadas and can cut it off from there.
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { decryptSecret, encryptSecret } from "./credentials.mjs";

const CONFIG_DIRECTORY = join(homedir(), ".config", "react-scan-lens");
const FILE = join(CONFIG_DIRECTORY, "tareas.json");
export const TAREAS_DEFAULT_URL = "http://127.0.0.1:4460";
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
    url = new URL(String(value ?? "").trim() || TAREAS_DEFAULT_URL);
  } catch {
    throw new Error("Esa URL no es válida. Ejemplo: http://127.0.0.1:4460");
  }
  if (!/^https?:$/.test(url.protocol)) throw new Error("La URL tiene que empezar con http:// o https://");
  return url.origin;
};

const call = async (url, path, { method = "GET", token, body } = {}) => {
  let response;
  try {
    response = await fetch(`${url}${path}`, {
      method,
      headers: { ...(body && { "content-type": "application/json" }), ...(token && { authorization: `Bearer ${token}` }) },
      body: body && JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch {
    throw Object.assign(new Error(`Tareas no responde en ${url}. ¿Está levantado?`), { unreachable: true });
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw Object.assign(new Error(data.error ?? `Tareas respondió ${response.status}`), { status: response.status });
  return data;
};

/** The token, for whoever talks to Tareas on the user's behalf (the MCP, later). */
export const tareasConnection = () => {
  const connection = readConnection();
  const token = connection?.token && decryptSecret(connection.token);
  return token ? { url: connection.url, token } : null;
};

/** What Ajustes shows: connected or not, as whom, and whether Tareas answers right now. */
export const tareasStatus = async () => {
  const connection = readConnection();
  if (!connection) return { connected: false, url: TAREAS_DEFAULT_URL };
  const base = { connected: true, url: connection.url, user: connection.user, connectedAt: connection.connectedAt };
  const token = decryptSecret(connection.token);
  if (!token) return { ...base, error: "No pude leer el token guardado. Desconecta y vuelve a conectar." };
  try {
    const me = await call(connection.url, "/api/integrations/me", { token });
    return { ...base, user: me.user ?? connection.user, stats: me.stats, reachable: true };
  } catch (error) {
    if (error.status === 401) return { ...base, revoked: true, error: "Tareas cortó esta conexión (la desconectaron desde Tareas). Vuelve a conectar." };
    return { ...base, reachable: false, error: error.message };
  }
};

export const connectTareas = async ({ url, email, password }) => {
  const origin = normalizeUrl(url);
  if (!String(email ?? "").trim() || !String(password ?? "")) throw new Error("Escribe el correo y la contraseña de tu cuenta de Tareas.");
  const data = await call(origin, "/api/integrations/connect", { method: "POST", body: { email, password, name: "Workspaces" } });
  // a previous connection's token is cut off in Tareas too, so Apps conectadas does not pile up
  const previous = tareasConnection();
  if (previous) await call(previous.url, "/api/integrations/me", { method: "DELETE", token: previous.token }).catch(() => {});
  writeConnection({ url: origin, token: encryptSecret(data.token), tokenId: data.id, user: data.user, connectedAt: new Date().toISOString() });
  return tareasStatus();
};

export const disconnectTareas = async () => {
  const connection = tareasConnection();
  // best effort: Tareas may be down, the local token goes away anyway
  if (connection) await call(connection.url, "/api/integrations/me", { method: "DELETE", token: connection.token }).catch(() => {});
  if (existsSync(FILE)) rmSync(FILE);
  return { connected: false, url: connection?.url ?? TAREAS_DEFAULT_URL };
};

/** The Tareas MCP for a session of this workspace: the workspace is its project there. Null if not connected. */
export const tareasMcp = (workspace) => {
  const connection = tareasConnection();
  if (!connection) return null;
  return {
    type: "http",
    url: `${connection.url}/api/mcp`,
    headers: {
      authorization: `Bearer ${connection.token}`,
      // headers are ASCII: names with accents go encoded, Tareas decodes them
      "x-workspace-id": String(workspace.id),
      "x-workspace-name": encodeURIComponent(workspace.name ?? workspace.id),
      "x-workspace-path": encodeURIComponent(workspace.path ?? ""),
    },
  };
};

export const TAREAS_RULES = `Tareas: el usuario lleva sus proyectos, tareas y apuntes en Tareas, con las herramientas del servidor "tareas". Este workspace es un proyecto ahí.
- Cuando pida anotar, recordar o dejar algo pendiente, o cuando quede una tarea por hacer, créala con crear_tarea; cuando la termines, márcala con actualizar_tarea (estado «Hecho») y deja un comentario corto de lo que hiciste.
- Las decisiones, resúmenes o información que valga la pena guardar van como apunte con crear_nota.
- Si pregunta por algo de antes (qué se decidió, qué falta, en qué quedó), busca primero con buscar o listar_tareas.
- Al crear algo, dile en una línea qué quedó y dónde, sin repetir todo.`;
