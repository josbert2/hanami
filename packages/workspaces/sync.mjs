// Sync between PCs through Lens Sync (packages/lens-sync, on your VPS). Local first: the app keeps reading and writing
// its own files; this module notices what changed, record by record (an agent, a note, a pedido, a preference, an
// attachment), pushes it, then pulls what other PCs changed since the last time and writes it into the files.
// The newest edit of each record wins. Pushing happens on the interval you pick (real time, every 5/10/30 min or by
// hand), always when Workspaces closes, and when a Claude run ends.
//
// What never leaves this PC: sync.json (the session), checkpoints (git SHAs of local repos), each profile's Claude login
// folder (the profile itself syncs), the active profile, Mochi's licensed companion files, the per-device prefs (current view, last seen…) and, for now,
// credentials (encrypted with this machine's key). Envs do travel, encrypted with your passphrase (envs.mjs). Workspace folders are per PC: a workspace made on another PC shows
// up here once you pick its folder on this one (sync-paths.json).
import { createHash } from "node:crypto";
import { createReadStream, createWriteStream, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, statSync, unlinkSync, watch, writeFileSync } from "node:fs";
import { Resolver, lookup as systemLookup } from "node:dns";
import { request as httpRequest } from "node:http";
import { request as httpsRequest } from "node:https";
import { homedir, hostname } from "node:os";
import { join } from "node:path";
import { pipeline } from "node:stream/promises";
import { PREFS_NOT_SEEDED } from "./db.mjs";
import { ACCOUNTS_DIR, prepareAccountDir } from "./profiles.mjs";

const CONFIG_DIRECTORY = join(homedir(), ".config", "react-scan-lens");
const SYNC_CONFIG_FILE = join(CONFIG_DIRECTORY, "sync.json");
const SYNC_STATE_FILE = join(CONFIG_DIRECTORY, "sync-state.json");
const SYNC_PATHS_FILE = join(CONFIG_DIRECTORY, "sync-paths.json");
const UPLOADS_DIRECTORY = join(homedir(), ".cache", "react-scan-lens", "workspaces-adjuntos");
export const SYNC_INTERVALS = { realtime: 0, "5m": 5 * 60_000, "10m": 10 * 60_000, "30m": 30 * 60_000, manual: null };
const REALTIME_DEBOUNCE_MS = 3000;
const REALTIME_PULL_MS = 60_000;
const SHUTDOWN_FLUSH_MS = 5000;
const PUSH_BATCH = 400;
const REQUEST_TIMEOUT_MS = 30_000;
const BLOB_TIMEOUT_MS = 30 * 60_000;

// ── Local files ──────────────────────────────────────────────────────────────────────────────────

const readJson = (file, fallback) => {
  try {
    return JSON.parse(readFileSync(file, "utf8"));
  } catch {
    return fallback;
  }
};
const writeJson = (file, value) => {
  mkdirSync(CONFIG_DIRECTORY, { recursive: true });
  const temporary = `${file}.${process.pid}.sync.tmp`;
  writeFileSync(temporary, `${JSON.stringify(value, null, 2)}\n`);
  renameSync(temporary, file);
};
// Key order doesn't count: the same record must hash the same however it was serialized on the way.
const canonical = (value) => (Array.isArray(value) ? value.map(canonical) : value && typeof value === "object" ? Object.fromEntries(Object.keys(value).sort().map((key) => [key, canonical(value[key])])) : value);
const hashOf = (value) => createHash("sha1").update(JSON.stringify(canonical(value ?? null))).digest("hex");

const config = { url: "", token: "", email: "", interval: "10m", enabled: false, deviceId: null, deviceName: hostname(), ...readJson(SYNC_CONFIG_FILE, {}) };
const saveConfig = () => writeJson(SYNC_CONFIG_FILE, config);
// known["store/id"] = { hash, updatedAt, pending, deleted?, materialized? }: what this PC last agreed with the server,
// plus the changes still waiting to go up. cursor = the server's sequence this PC has pulled up to.
const state = { initialized: false, cursor: 0, known: {}, uploadHashes: {}, ...readJson(SYNC_STATE_FILE, {}) };
let stateDirty = false;
const saveState = () => {
  if (!stateDirty) return;
  writeJson(SYNC_STATE_FILE, state);
  stateDirty = false;
};

// ── Adapters: how each local file becomes records (extract) and back (build) ─────────────────────
// extract(value) → Map(id → data). build(records, current) → { value, skipped:Set(id) }; skipped = records this PC
// can't place yet (a workspace without a folder here).

const sortedItems = (records) => [...records.values()].sort((a, b) => (a.position ?? 0) - (b.position ?? 0)).map((record) => record.item);
const groupInto = (groups, key) => groups.get(key) ?? groups.set(key, new Map()).get(key);

// Any JSON file: a list of objects with an id becomes one record per item; an object, one per key.
const autoAdapter = ({ idKey = "id", keepDeletes = true } = {}) => ({
  keepDeletes,
  extract: (value) => {
    const records = new Map();
    if (Array.isArray(value)) {
      records.set("__shape", "array");
      value.forEach((item, position) => item?.[idKey] !== undefined && records.set(String(item[idKey]), { position, item }));
    } else if (value && typeof value === "object") {
      records.set("__shape", "object");
      for (const [key, entry] of Object.entries(value)) records.set(key, entry);
    }
    return records;
  },
  build: (records) => {
    const entries = new Map([...records].filter(([id]) => id !== "__shape"));
    return { value: records.get("__shape") === "array" ? sortedItems(entries) : Object.fromEntries(entries), skipped: new Set() };
  },
});

// Workspaces: the folder is per PC, so it never goes up; the rest of the workspace does.
const workspacesAdapter = {
  keepDeletes: true,
  extract: (value) => {
    const records = new Map();
    (Array.isArray(value) ? value : []).forEach(({ path, ...workspace }, position) => records.set(workspace.id, { position, item: workspace }));
    return records;
  },
  build: (records, current) => {
    const localPaths = new Map((Array.isArray(current) ? current : []).map((workspace) => [workspace.id, workspace.path]));
    const chosenPaths = readJson(SYNC_PATHS_FILE, {});
    const skipped = new Set();
    const list = [];
    for (const [id, record] of [...records].sort((a, b) => (a[1].position ?? 0) - (b[1].position ?? 0))) {
      const path = localPaths.get(id) ?? chosenPaths[id];
      if (path) list.push({ ...record.item, path });
      else skipped.add(id);
    }
    return { value: list, skipped };
  },
};

// Pedidos: { workspaceId: [pedidos], "workspaceId:last": n } → one record per pedido and one per counter.
const pedidosAdapter = {
  keepDeletes: true,
  extract: (value) => {
    const records = new Map();
    for (const [key, entry] of Object.entries(value ?? {})) {
      if (key.endsWith(":last")) records.set(`counter:${key}`, entry);
      else (entry ?? []).forEach((pedido, position) => records.set(pedido.id, { workspaceId: key, position, item: pedido }));
    }
    return records;
  },
  build: (records) => {
    const value = {};
    const byWorkspace = new Map();
    for (const [id, record] of records) {
      if (id.startsWith("counter:")) value[id.slice("counter:".length)] = record;
      else groupInto(byWorkspace, record.workspaceId).set(id, record);
    }
    for (const [workspaceId, pedidos] of byWorkspace) value[workspaceId] = sortedItems(pedidos);
    return { value, skipped: new Set() };
  },
};

// The browser's preferences (prefs.json, kept by db.mjs). A list of objects with an id (the notes) goes one record per
// item, so two PCs editing different notes don't step on each other; the rest, one record per key.
const prefsAdapter = {
  keepDeletes: true,
  extract: (value) => {
    const records = new Map();
    for (const [key, raw] of Object.entries(value ?? {})) {
      if (PREFS_NOT_SEEDED.test(key)) continue;
      let parsed;
      try {
        parsed = typeof raw === "string" ? JSON.parse(raw) : raw;
      } catch {}
      if (Array.isArray(parsed) && parsed.every((item) => item && typeof item === "object" && typeof item.id === "string") && parsed.length) {
        records.set(`${key}#`, "list");
        parsed.forEach((item, position) => records.set(`${key}#${item.id}`, { position, item }));
      } else records.set(key, raw);
    }
    return records;
  },
  build: (records, current) => {
    const value = Object.fromEntries(Object.entries(current ?? {}).filter(([key]) => PREFS_NOT_SEEDED.test(key)));
    const lists = new Map();
    for (const [id, record] of records) {
      const separator = id.indexOf("#");
      if (separator < 0) value[id] = record;
      else if (separator === id.length - 1) groupInto(lists, id.slice(0, -1));
      else groupInto(lists, id.slice(0, separator)).set(id, record);
    }
    for (const [key, items] of lists) if (records.has(`${key}#`)) value[key] = JSON.stringify(sortedItems(items));
    return { value, skipped: new Set() };
  },
};

// Profiles: name, color, its workspaces and whether it uses its own Claude account travel; the folder with that
// account's login doesn't (on another PC it's prepared empty, and you log in to Claude there once), nor which profile
// is active on this PC.
const profilesAdapter = {
  keepDeletes: true,
  extract: (value) => {
    const records = new Map();
    (value?.profiles ?? []).forEach(({ configDir, ...profile }, position) => records.set(profile.id, { position, item: profile }));
    return records;
  },
  build: (records, current) => {
    const localDirs = new Map((current?.profiles ?? []).map((profile) => [profile.id, profile.configDir]));
    const profiles = sortedItems(records).map((profile) => {
      let configDir = localDirs.get(profile.id) ?? null;
      if (!configDir && profile.account === "own") {
        configDir = join(ACCOUNTS_DIR, profile.id);
        prepareAccountDir(configDir);
      }
      return { ...profile, configDir };
    });
    return { value: { activeId: current?.activeId ?? "principal", profiles }, skipped: new Set() };
  },
};

const STORES = {
  agents: { file: "agents.json", adapter: autoAdapter() },
  profiles: { file: "profiles.json", adapter: profilesAdapter },
  workspaces: { file: "workspaces.json", adapter: workspacesAdapter },
  pedidos: { file: "pedidos.json", adapter: pedidosAdapter },
  // The local run log keeps only the last 500: what falls off it isn't a deletion.
  "run-log": { file: "run-log.json", adapter: autoAdapter({ idKey: "runId", keepDeletes: false }) },
  tabs: { file: "tabs.json", adapter: autoAdapter() },
  board: { file: "board.json", adapter: autoAdapter() },
  settings: { file: "workspaces-settings.json", adapter: autoAdapter() },
  "agent-versions": { file: "agent-versions.json", adapter: autoAdapter() },
  "agent-suggestions": { file: "agent-suggestions.json", adapter: autoAdapter() },
  "agent-comments": { file: "agent-comments.json", adapter: autoAdapter() },
  mentor: { file: "mentor.json", adapter: autoAdapter() },
  prefs: { file: "prefs.json", adapter: prefsAdapter },
  // Already encrypted with the passphrase from envs.mjs: Lens Sync only gets ciphertext.
  envs: { file: "envs.json", adapter: autoAdapter() },
  // The workspace logos for the web (logos.mjs).
  logos: { file: "logos.json", adapter: autoAdapter() },
};
const fileOf = (store) => join(CONFIG_DIRECTORY, STORES[store].file);
const SYNCED_FILES = new Set(Object.values(STORES).map((entry) => entry.file));

// ── Status & events ──────────────────────────────────────────────────────────────────────────────

const status = { running: false, lastSyncAt: 0, lastPushAt: 0, lastError: "", pushed: 0, pulled: 0 };
let emit = () => {};
const publicStatus = () => ({
  configured: Boolean(config.url && config.token),
  enabled: config.enabled,
  url: config.url,
  email: config.email,
  deviceName: config.deviceName,
  deviceId: config.deviceId,
  interval: config.interval,
  intervals: Object.keys(SYNC_INTERVALS),
  pending: Object.values(state.known).filter((known) => known.pending).length,
  cursor: state.cursor,
  remoteWorkspaces: Object.entries(state.known)
    .filter(([key, known]) => key.startsWith("workspaces/") && known.materialized === false && !known.deleted)
    .map(([key, known]) => ({ id: key.slice("workspaces/".length), name: known.name ?? key.slice("workspaces/".length) })),
  ...status,
});
const notify = () => emit({ type: "sync", status: publicStatus() });

// ── Server ───────────────────────────────────────────────────────────────────────────────────────

// A new subdomain stays "not found" for up to an hour in the router's cache even after it exists; when the PC's own DNS
// can't find the server, Cloudflare's and Google's are asked directly.
const publicResolver = new Resolver();
publicResolver.setServers(["1.1.1.1", "8.8.8.8"]);
const lookup = (hostname, options, callback) =>
  systemLookup(hostname, options, (error, address, family) => {
    if (!error || !["ENOTFOUND", "EAI_AGAIN"].includes(error.code)) return callback(error, address, family);
    publicResolver.resolve4(hostname, (fallbackError, addresses) => {
      if (fallbackError || !addresses?.length) return callback(error);
      if (options.all) return callback(null, addresses.map((fallbackAddress) => ({ address: fallbackAddress, family: 4 })));
      callback(null, addresses[0], 4);
    });
  });
const readAll = async (stream) => {
  const chunks = [];
  for await (const chunk of stream) chunks.push(chunk);
  return Buffer.concat(chunks).toString("utf8");
};
const friendlyError = (error) => {
  if (["ENOTFOUND", "EAI_AGAIN"].includes(error.code)) return new Error("No se encontró el servidor: revisa la dirección");
  if (["ECONNREFUSED", "ECONNRESET", "ETIMEDOUT", "EHOSTUNREACH"].includes(error.code) || error.name === "TimeoutError") return new Error("No se pudo llegar al servidor; se reintenta solo");
  return error;
};
const request = (path, { method = "GET", body, file, token = config.token, url = config.url } = {}) =>
  new Promise((resolveResponse, rejectResponse) => {
    const target = new URL(`${url}/v1${path}`);
    const payload = body ? JSON.stringify(body) : null;
    const headers = { Authorization: `Bearer ${token}` };
    if (payload) Object.assign(headers, { "Content-Type": "application/json", "Content-Length": Buffer.byteLength(payload) });
    if (file) Object.assign(headers, { "Content-Type": "application/octet-stream", "Content-Length": statSync(file).size });
    const timeout = file || path.startsWith("/blobs/") ? BLOB_TIMEOUT_MS : REQUEST_TIMEOUT_MS;
    const outgoing = (target.protocol === "https:" ? httpsRequest : httpRequest)(target, { method, headers, lookup, timeout }, async (response) => {
      if (response.statusCode < 400) return resolveResponse(response);
      const text = await readAll(response).catch(() => "");
      let message = `El servidor respondió ${response.statusCode}`;
      try {
        message = JSON.parse(text).error ?? message;
      } catch {}
      rejectResponse(Object.assign(new Error(message), { status: response.statusCode }));
    });
    outgoing.on("timeout", () => outgoing.destroy(Object.assign(new Error("Tiempo agotado"), { name: "TimeoutError" })));
    outgoing.on("error", (error) => rejectResponse(friendlyError(error)));
    if (file) createReadStream(file).on("error", (error) => outgoing.destroy(error)).pipe(outgoing);
    else outgoing.end(payload ?? undefined);
  });
const requestJson = async (path, options) => JSON.parse(await readAll(await request(path, options)));

// ── Attachments: records { sha256, size } plus the file itself as a blob ─────────────────────────

const uploadsOnDisk = () => {
  const records = new Map();
  if (!existsSync(UPLOADS_DIRECTORY)) return records;
  for (const name of readdirSync(UPLOADS_DIRECTORY)) {
    if (name.includes(".tmp") || name.endsWith(".part")) continue;
    const file = join(UPLOADS_DIRECTORY, name);
    const stat = statSync(file);
    if (!stat.isFile()) continue;
    // Hashing every file on every pass is slow; its size and date say when it has to be hashed again.
    const cached = state.uploadHashes[name];
    if (cached?.size !== stat.size || cached?.mtime !== stat.mtimeMs) {
      state.uploadHashes[name] = { size: stat.size, mtime: stat.mtimeMs, sha256: createHash("sha256").update(readFileSync(file)).digest("hex") };
      stateDirty = true;
    }
    records.set(name, { sha256: state.uploadHashes[name].sha256, size: stat.size });
  }
  return records;
};
const uploadBlobs = async (uploads) => {
  if (!uploads.length) return;
  const { missing } = await requestJson("/blobs/missing", { method: "POST", body: { hashes: [...new Set(uploads.map((upload) => upload.data.sha256))] } });
  for (const hash of missing) {
    const upload = uploads.find((candidate) => candidate.data.sha256 === hash);
    await request(`/blobs/${hash}`, { method: "PUT", file: join(UPLOADS_DIRECTORY, upload.id) });
  }
};
const downloadUpload = async (name, sha256) => {
  const target = join(UPLOADS_DIRECTORY, name);
  if (existsSync(target) && state.uploadHashes[name]?.sha256 === sha256) return;
  mkdirSync(UPLOADS_DIRECTORY, { recursive: true });
  const partial = `${target}.sync.part`;
  const response = await request(`/blobs/${sha256}`);
  await pipeline(response, createWriteStream(partial));
  renameSync(partial, target);
  const stat = statSync(target);
  state.uploadHashes[name] = { size: stat.size, mtime: stat.mtimeMs, sha256 };
  stateDirty = true;
};

// ── Scan: what changed locally since the last agreement with the server ───────────────────────────

const localRecords = (store) => {
  if (store === "uploads") return uploadsOnDisk();
  if (!existsSync(fileOf(store))) return null;
  return STORES[store].adapter.extract(readJson(fileOf(store), undefined));
};
// A change is dated by when its file was last written (not when it was noticed), so with a 10-minute interval an
// older edit found late still loses to a newer one from another PC.
const scan = () => {
  for (const store of [...Object.keys(STORES), "uploads"]) {
    const records = localRecords(store);
    if (!records) continue;
    const editedAt = store === "uploads" ? Date.now() : Math.round(statSync(fileOf(store)).mtimeMs);
    for (const [id, data] of records) {
      const key = `${store}/${id}`;
      const hash = hashOf(data);
      const known = state.known[key];
      if (known && known.hash === hash && !known.deleted) {
        if (known.materialized === false) {
          delete known.materialized;
          stateDirty = true;
        }
        continue;
      }
      const updatedAt = store === "uploads" ? Math.round(state.uploadHashes[id]?.mtime ?? editedAt) : editedAt;
      state.known[key] = { hash, updatedAt: Math.max(updatedAt, (known?.updatedAt ?? 0) + 1), pending: true, ...(store === "workspaces" ? { name: data.item?.name } : {}) };
      stateDirty = true;
    }
    if (store !== "uploads" && !STORES[store].adapter.keepDeletes) continue;
    for (const [key, known] of Object.entries(state.known)) {
      if (!key.startsWith(`${store}/`) || known.deleted || known.materialized === false) continue;
      if (records.has(key.slice(store.length + 1))) continue;
      state.known[key] = { hash: "deleted", updatedAt: Math.max(editedAt, known.updatedAt + 1), pending: true, deleted: true };
      stateDirty = true;
    }
  }
};

// ── Apply: writes what came from the server into the local files ──────────────────────────────────

const applyRemote = async (changes) => {
  const incoming = new Map();
  for (const change of changes) {
    const key = `${change.store}/${change.id}`;
    const known = state.known[key];
    // A local edit not pushed yet that is newer stays (it wins when it goes up).
    if (known?.pending && (known.updatedAt > change.updatedAt || (known.updatedAt === change.updatedAt && config.deviceId > change.device))) continue;
    state.known[key] = {
      hash: change.deleted ? "deleted" : hashOf(change.data),
      updatedAt: change.updatedAt,
      pending: false,
      ...(change.deleted ? { deleted: true } : {}),
      ...(change.store === "workspaces" && !change.deleted ? { name: change.data?.item?.name } : {}),
    };
    stateDirty = true;
    if (change.store === "uploads") {
      if (change.deleted) {
        if (existsSync(join(UPLOADS_DIRECTORY, change.id))) unlinkSync(join(UPLOADS_DIRECTORY, change.id));
        delete state.uploadHashes[change.id];
      } else await downloadUpload(change.id, change.data.sha256).catch((error) => (status.lastError = `Adjunto ${change.id}: ${error.message}`));
      continue;
    }
    if (STORES[change.store]) groupInto(incoming, change.store).set(change.id, change);
  }
  const changedPrefs = {};
  for (const [store, storeChanges] of incoming) {
    const current = readJson(fileOf(store), undefined);
    const records = STORES[store].adapter.extract(current) ?? new Map();
    for (const [id, change] of storeChanges) {
      if (change.deleted) records.delete(id);
      else records.set(id, change.data);
      if (store === "prefs") changedPrefs[id.split("#")[0]] = true;
    }
    const { value, skipped } = STORES[store].adapter.build(records, current);
    for (const id of skipped) if (state.known[`${store}/${id}`]) state.known[`${store}/${id}`].materialized = false;
    writeJson(fileOf(store), value);
  }
  if (Object.keys(changedPrefs).length) {
    const prefs = readJson(fileOf("prefs"), {});
    emit({ type: "sync-prefs", prefs: Object.fromEntries(Object.keys(changedPrefs).map((key) => [key, prefs[key] ?? null])) });
  }
  if (incoming.size) emit({ type: "sync-applied", stores: [...incoming.keys()] });
};

// ── One full pass: pull, apply, scan, push ───────────────────────────────────────────────────────

const pull = async () => {
  for (let more = true; more; ) {
    const page = await requestJson(`/pull?since=${state.cursor}`);
    // This PC's own changes come back too; they are already here.
    const foreign = page.changes.filter((change) => change.device !== config.deviceId || !state.known[`${change.store}/${change.id}`]);
    if (foreign.length) {
      await applyRemote(foreign);
      status.pulled += foreign.length;
    }
    state.cursor = page.cursor;
    stateDirty = true;
    more = page.more;
  }
};
const push = async () => {
  const pending = Object.entries(state.known).filter(([, known]) => known.pending);
  if (!pending.length) return;
  const localByStore = new Map();
  const changes = [];
  for (const [key, known] of pending) {
    const store = key.slice(0, key.indexOf("/"));
    const id = key.slice(store.length + 1);
    if (known.deleted) {
      changes.push({ store, id, updatedAt: known.updatedAt, deleted: true });
      continue;
    }
    if (!localByStore.has(store)) localByStore.set(store, localRecords(store) ?? new Map());
    const data = localByStore.get(store).get(id);
    if (data !== undefined) changes.push({ store, id, updatedAt: known.updatedAt, data });
  }
  await uploadBlobs(changes.filter((change) => change.store === "uploads" && !change.deleted));
  for (let index = 0; index < changes.length; index += PUSH_BATCH) {
    const batch = changes.slice(index, index + PUSH_BATCH);
    const result = await requestJson("/push", { method: "POST", body: { changes: batch } });
    const sentAt = new Map(batch.map((change) => [`${change.store}/${change.id}`, change.updatedAt]));
    for (const accepted of result.accepted) {
      const key = `${accepted.store}/${accepted.id}`;
      // Only if it didn't change again while the request was out.
      if (state.known[key]?.updatedAt === sentAt.get(key)) state.known[key].pending = false;
    }
    // Another PC's newer version: it comes down instead.
    if (result.rejected.length) {
      for (const rejected of result.rejected) state.known[`${rejected.store}/${rejected.id}`].pending = false;
      await applyRemote(result.rejected);
    }
    status.pushed += result.accepted.length;
    stateDirty = true;
  }
  status.lastPushAt = Date.now();
};

let running = null;
export const syncNow = () => {
  if (!config.url || !config.token) return Promise.resolve(publicStatus());
  running ??= (async () => {
    status.running = true;
    notify();
    try {
      // First time on this PC (or against a new server): what the server has wins, then what only this PC has goes up.
      if (!state.initialized) {
        Object.assign(state, { known: {}, cursor: 0 });
        await pull();
        state.initialized = true;
      } else {
        // Local edits are noted before pulling, so a pull never overwrites one that is newer.
        scan();
        await pull();
      }
      scan();
      await push();
      Object.assign(status, { lastSyncAt: Date.now(), lastError: "" });
    } catch (error) {
      status.lastError = error.message;
      // The session was closed from another PC (or the account changed): this PC has to log in again.
      if (error.status === 401) {
        Object.assign(config, { token: "", enabled: false, deviceId: null });
        saveConfig();
        reschedule();
      }
    } finally {
      saveState();
      status.running = false;
      running = null;
      notify();
    }
    return publicStatus();
  })();
  return running;
};

// ── Scheduling ───────────────────────────────────────────────────────────────────────────────────

let intervalTimer = null;
let realtimeTimer = null;
const isActive = () => Boolean(config.enabled && config.url && config.token);
const reschedule = () => {
  clearInterval(intervalTimer);
  intervalTimer = null;
  if (!isActive()) return;
  const every = config.interval === "realtime" ? REALTIME_PULL_MS : SYNC_INTERVALS[config.interval];
  if (every) intervalTimer = setInterval(() => void syncNow(), every);
};
// A local change: in real time it goes up a few seconds later; otherwise it waits for the interval.
const onLocalChange = () => {
  if (!isActive() || config.interval !== "realtime") return;
  clearTimeout(realtimeTimer);
  realtimeTimer = setTimeout(() => void syncNow(), REALTIME_DEBOUNCE_MS);
};

export const startSync = ({ onEvent }) => {
  emit = onEvent;
  mkdirSync(CONFIG_DIRECTORY, { recursive: true });
  mkdirSync(UPLOADS_DIRECTORY, { recursive: true });
  watch(CONFIG_DIRECTORY, (event, name) => name && SYNCED_FILES.has(name) && onLocalChange());
  watch(UPLOADS_DIRECTORY, (event, name) => name && !name.includes(".tmp") && !name.endsWith(".part") && onLocalChange());
  reschedule();
  if (isActive()) void syncNow();
};
// When a Claude run ends and when Workspaces closes: whatever is pending goes up (after a pull, so nothing newer is
// overwritten), with a time limit so closing never hangs.
export const flushSync = (timeoutMs = SHUTDOWN_FLUSH_MS) => (isActive() ? Promise.race([syncNow(), new Promise((resolveTimeout) => setTimeout(resolveTimeout, timeoutMs))]) : Promise.resolve());

// ── Check: is everything this PC has on the server? Per group, what's here, what's there, and what still waits ─────

const CHECK_GROUPS = [
  ["agents", "Agentes"],
  ["notes", "Notas"],
  ["profiles", "Perfiles"],
  ["prefs", "Preferencias"],
  ["workspaces", "Workspaces"],
  ["pedidos", "Pedidos"],
  ["uploads", "Adjuntos"],
  ["run-log", "Historial de corridas"],
  ["tabs", "Pestañas guardadas"],
  ["settings", "Ajustes de workspaces"],
  ["board", "Tablero"],
  ["mentor", "Mentor"],
  ["agent-versions", "Versiones de agentes"],
  ["agent-suggestions", "Sugerencias del Mentor"],
  ["agent-comments", "Comentarios del Mentor"],
];
const groupOf = (store, id) => (store === "prefs" && id.startsWith("lens-ws-notes#") ? "notes" : store);
const isMarker = (id) => id === "__shape" || id.endsWith("#");
export const checkSync = async () => {
  const server = await requestJson("/stats");
  // Notes the latest local edits first, so "waiting" is up to date.
  scan();
  saveState();
  const local = {};
  const pending = {};
  for (const store of [...Object.keys(STORES), "uploads"]) {
    for (const id of (localRecords(store) ?? new Map()).keys()) if (!isMarker(id)) local[groupOf(store, id)] = (local[groupOf(store, id)] ?? 0) + 1;
  }
  for (const [key, known] of Object.entries(state.known)) {
    const store = key.slice(0, key.indexOf("/"));
    const id = key.slice(store.length + 1);
    if (known.pending && !isMarker(id)) pending[groupOf(store, id)] = (pending[groupOf(store, id)] ?? 0) + 1;
  }
  const rows = CHECK_GROUPS.filter(([group]) => local[group] || server.groups[group] || pending[group]).map(([group, label]) => {
    const here = local[group] ?? 0;
    const there = server.groups[group] ?? 0;
    return { group, label, local: here, server: there, pending: pending[group] ?? 0, ok: !pending[group] && there >= here };
  });
  return { checkedAt: Date.now(), ok: rows.every((row) => row.ok), rows };
};

// ── Settings from the panel ──────────────────────────────────────────────────────────────────────

export const syncStatus = () => publicStatus();
// The signed-in session, for the phone relay (phone-relay.mjs); null while signed out or paused.
export const syncSession = () => (isActive() ? { url: config.url, token: config.token } : null);
export const configureSync = async ({ interval, enabled, deviceName }) => {
  if (interval !== undefined) {
    if (!(interval in SYNC_INTERVALS)) throw new Error("Intervalo no válido");
    config.interval = interval;
  }
  if (enabled !== undefined) config.enabled = Boolean(enabled);
  if (deviceName !== undefined) config.deviceName = String(deviceName).slice(0, 80);
  saveConfig();
  reschedule();
  if (isActive()) void syncNow();
  return publicStatus();
};
// Logging in from this PC: the server gives it its own session. Another account (or server) starts from scratch: what
// that account has comes down first, then what only this PC has goes up.
export const loginSync = async ({ url, email, password, deviceName }) => {
  const nextUrl = String(url ?? "").trim().replace(/\/+$/, "");
  if (!/^https?:\/\//.test(nextUrl)) throw new Error("La dirección tiene que empezar con https://");
  const session = await requestJson("/auth/login", { method: "POST", url: nextUrl, token: "", body: { email, password, device: String(deviceName ?? "").trim() || hostname() } });
  if (nextUrl !== config.url || session.user.email !== config.email) Object.assign(state, { initialized: false, cursor: 0, known: {} });
  Object.assign(config, { url: nextUrl, token: session.token, email: session.user.email, deviceId: session.device.id, deviceName: session.device.name, enabled: true });
  saveConfig();
  stateDirty = true;
  saveState();
  reschedule();
  void syncNow();
  return publicStatus();
};
// Logging out: what's pending goes up first, then this PC's session is closed on the server. The files stay as they are.
export const logoutSync = async () => {
  await flushSync();
  if (config.token && config.deviceId) await requestJson(`/devices/${encodeURIComponent(config.deviceId)}`, { method: "DELETE" }).catch(() => {});
  Object.assign(config, { token: "", enabled: false, deviceId: null });
  Object.assign(state, { initialized: false, cursor: 0, known: {} });
  saveConfig();
  stateDirty = true;
  saveState();
  reschedule();
  notify();
  return publicStatus();
};
export const changeSyncPassword = ({ current, next }) => requestJson("/auth/password", { method: "POST", body: { current, next } });
export const syncDevices = async () => (await requestJson("/devices")).devices;
export const revokeDevice = (id) => requestJson(`/devices/${encodeURIComponent(id)}`, { method: "DELETE" });

// A workspace from another PC shows up here once it has a folder on this one: the folder is saved, and the next pull
// starts over so the workspace is written into workspaces.json.
export const setWorkspaceFolder = async (workspaceId, path) => {
  if (!path || !existsSync(path) || !statSync(path).isDirectory()) throw new Error("Esa carpeta no existe en esta PC");
  writeJson(SYNC_PATHS_FILE, { ...readJson(SYNC_PATHS_FILE, {}), [workspaceId]: path });
  if (state.known[`workspaces/${workspaceId}`]) state.known[`workspaces/${workspaceId}`].hash = "";
  state.cursor = 0;
  stateDirty = true;
  return syncNow();
};
