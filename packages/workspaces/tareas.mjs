// Tareas: your own task manager (projects, tasks, notes, its RAG), the brain behind the workspaces.
// You make a token in Tareas (Ajustes → Apps conectadas: name, permissions, expiry) and paste it here; Workspaces
// keeps it encrypted with the credentials key. Tareas can revoke it from there.
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { decryptSecret, encryptSecret } from "./credentials.mjs";

const CONFIG_DIRECTORY = join(homedir(), ".config", "react-scan-lens");
const FILE = join(CONFIG_DIRECTORY, "tareas.json");
export const TAREAS_DEFAULT_URL = "http://127.0.0.1:4460";
const TIMEOUT_MS = 5000;
// how Workspaces shows up in Tareas → Ajustes → Apps conectadas
const ICON_FILE = new URL("../workspaces-desktop/src-tauri/icons/128x128.png", import.meta.url);
const ownAddress = () => `http://127.0.0.1:${process.env.LENS_WORKSPACES_PORT ?? 4360}`;
const iconData = () => {
  try {
    return `data:image/png;base64,${readFileSync(ICON_FILE).toString("base64")}`;
  } catch {
    return null;
  }
};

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

/** tells Tareas who is using the token: name, icon and address */
const announce = (url, token) => call(url, "/api/integrations/me/client", { method: "PUT", token, body: { name: "Workspaces", icon: iconData(), url: ownAddress() } });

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
    // Tareas lost who we are (an older connection, or it was cleared): say it again
    if (me.app && !me.app.connected) await announce(connection.url, token).catch(() => {});
    return { ...base, user: me.user ?? connection.user, app: me.app, stats: me.stats, reachable: true };
  } catch (error) {
    if (error.status === 401) return { ...base, revoked: true, error: "El token ya no sirve: lo revocaron en Tareas o venció. Crea otro y vuelve a conectar." };
    return { ...base, reachable: false, error: error.message };
  }
};

/** checks the token against Tareas and keeps it */
export const connectTareas = async ({ url, token }) => {
  const origin = normalizeUrl(url);
  const plain = String(token ?? "").trim();
  if (!/^tar_[\w-]{20,}$/.test(plain)) throw new Error("Pega el token completo que te dio Tareas (empieza con tar_).");
  const me = await call(origin, "/api/integrations/me", { token: plain }).catch((error) => {
    throw error.status === 401 ? new Error("Tareas no reconoce ese token: puede que lo hayan revocado o que haya vencido.") : error;
  });
  writeConnection({ url: origin, token: encryptSecret(plain), tokenId: me.app?.id, user: me.user, connectedAt: new Date().toISOString() });
  await announce(origin, plain).catch(() => {});
  return tareasStatus();
};

/** forgets the token here; it stays valid in Tareas until you revoke it there (it is yours, not Workspaces') */
export const disconnectTareas = async () => {
  const connection = readConnection();
  // Tareas shows it as not connected (the token itself stays valid until you revoke it there)
  const live = tareasConnection();
  if (live) await call(live.url, "/api/integrations/me/client", { method: "DELETE", token: live.token }).catch(() => {});
  if (existsSync(FILE)) rmSync(FILE);
  return { connected: false, url: connection?.url ?? TAREAS_DEFAULT_URL };
};

/** Tareas' spaces with their lists, for the per-workspace picker in the composer */
export const tareasSpaces = async () => {
  const connection = tareasConnection();
  if (!connection) return { connected: false, spaces: [] };
  const { spaces } = await call(connection.url, "/api/integrations/me/spaces", { token: connection.token });
  return { connected: true, url: connection.url, spaces };
};

// "Wasin App", "wasin-app" and "Wasin  app" are the same project
const normName = (value) => String(value ?? "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "");
const normPath = (value) => String(value ?? "").trim().replace(/^~(?=\/|$)/, homedir()).replace(/\/+$/, "");

/** The space that belongs to a workspace nobody linked yet: the one in its folder, else the one with its name. */
export const matchTareasSpace = (workspace, spaces) =>
  spaces.find((space) => space.folder && normPath(space.folder) === normPath(workspace.path)) ??
  spaces.find((space) => normName(space.name) && normName(space.name) === normName(workspace.name)) ??
  null;

/** The Tareas MCP for a session of this workspace: its project there, or the space it is linked to.
 *  Null if not connected or switched off for this workspace. */
export const tareasMcp = (workspace) => {
  const connection = tareasConnection();
  if (!connection || workspace.tareas?.on === false) return null;
  return {
    type: "http",
    url: `${connection.url}/api/mcp`,
    headers: {
      authorization: `Bearer ${connection.token}`,
      // headers are ASCII: names with accents go encoded, Tareas decodes them
      "x-workspace-id": String(workspace.id),
      "x-workspace-name": encodeURIComponent(workspace.name ?? workspace.id),
      "x-workspace-path": encodeURIComponent(workspace.path ?? ""),
      ...(workspace.tareas?.space && { "x-tareas-space": workspace.tareas.space }),
    },
  };
};

export const TAREAS_RULES = `Tareas: el usuario lleva sus proyectos, tareas y apuntes en Tareas, con las herramientas del servidor "tareas". Este workspace es un proyecto ahí (o un espacio, si está enlazado a uno). Tareas manda sobre las listas del chat:
- Cuando pida crear, anotar, recordar o dejar pendiente una tarea ("créame una tarea", "anota que…", "recuérdame…"), guárdala en Tareas con crear_tarea. No la escribas como checklist en el chat: las casillas del chat son solo para planes y pasos de esta conversación.
- Si son varias tareas, crea cada una con crear_tarea. Con fecha ("mañana", "el viernes"), pásala en vence como AAAA-MM-DD.
- Cuando termines una, márcala con actualizar_tarea (estado «Hecho») y deja un comentario corto de lo que hiciste.
- Las decisiones, resúmenes o información que valga la pena guardar van como apunte con crear_nota.
- Si pregunta por algo de antes (qué se decidió, qué falta, en qué quedó), busca primero con buscar o listar_tareas.
- Al crear algo, dile en una línea qué quedó y dónde, sin repetir todo.`;

/** A task in a Tareas space (the annotation popup's "A Tareas"), and later its link to the pedido it became. */
export const tareasCreateTask = (space, title, description, { list, newList, note } = {}) => {
  const connection = tareasConnection();
  if (!connection) throw new Error("Workspaces no está conectado a Tareas (Ajustes → Integraciones → Tareas).");
  return call(connection.url, "/api/integrations/me/tasks", { method: "POST", token: connection.token, body: { space, title, description, list, newList, note } });
};
export const tareasLinkTask = (taskId, sent) => {
  const connection = tareasConnection();
  if (!connection) return Promise.resolve(null);
  return call(connection.url, `/api/integrations/me/tasks/${encodeURIComponent(taskId)}/sent`, { method: "POST", token: connection.token, body: sent });
};

// The chat's own Tareas list: the tasks Claude made there with the Tareas MCP, read from the board (tasks:read) and
// checked with PATCH /me/tasks/:id (tasks:write).
const boardOf = (connection) => call(connection.url, "/api/integrations/me/board", { token: connection.token });
const statesOf = (list, task) => {
  const status = list?.statuses?.find((candidate) => candidate.id === task.statusId);
  return { status: status?.name ?? null, done: Boolean(status?.done), running: Boolean(status && !status.done && status.id !== list.statuses[0]?.id) };
};

/** These tasks as Tareas has them now (the ones that no longer exist are left out). */
export const tareasTasks = async (ids) => {
  const connection = tareasConnection();
  if (!connection) throw new Error("Workspaces no está conectado a Tareas (Ajustes → Integraciones → Tareas).");
  const { lists, tasks } = await boardOf(connection);
  const listsById = new Map(lists.map((list) => [list.id, list]));
  const byId = new Map(tasks.map((task) => [task.id, task]));
  return ids.flatMap((id) => {
    const task = byId.get(id);
    if (!task) return [];
    const list = listsById.get(task.listId);
    const statuses = (list?.statuses ?? []).map((status) => ({ id: status.id, name: status.name, color: status.color ?? null, done: Boolean(status.done) }));
    return [{ id: task.id, name: task.name, statusId: task.statusId, statuses, ...statesOf(list, task), project: list?.name ?? null, url: `${connection.url}/#/list/${task.listId}/list?t=${task.id}` }];
  });
};

/** Moves a task to one of its list's statuses (statusId), or checks it (done: its list's done status) or unchecks it. */
export const tareasSetStatus = async (id, { statusId, done }) => {
  const connection = tareasConnection();
  if (!connection) throw new Error("Workspaces no está conectado a Tareas (Ajustes → Integraciones → Tareas).");
  const { lists, tasks } = await boardOf(connection);
  const task = tasks.find((candidate) => candidate.id === id);
  if (!task) throw Object.assign(new Error("Esa tarea ya no existe en Tareas."), { status: 404 });
  const statuses = lists.find((list) => list.id === task.listId)?.statuses ?? [];
  const status = statusId ? statuses.find((candidate) => candidate.id === statusId) : done ? statuses.find((candidate) => candidate.done) : statuses[0];
  if (!status) throw new Error("Ese estado no es de la lista de esta tarea.");
  await call(connection.url, `/api/integrations/me/tasks/${encodeURIComponent(id)}`, { method: "PATCH", token: connection.token, body: { statusId: status.id } });
  return { id, statusId: status.id };
};
