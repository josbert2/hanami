// Workspaces data lives in MySQL (container react-scan-lens-mysql, 127.0.0.1:3350, database "workspaces").
// Workspaces, pedidos, profiles, agents, runs and checkpoints get real tables; the rest (board, settings, the
// browser's preferences…) goes to ws_kv. The JSON files under ~/.config/react-scan-lens stay as a local mirror: the
// app keeps reading them (fast and synchronous), every change to them reaches MySQL within ~300 ms, and at start a
// missing or older file is restored from MySQL. If MySQL is down the app keeps working on the files and catches up.
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, statSync, utimesSync, watch, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join, relative } from "node:path";
import mysql from "mysql2/promise";

const CONFIG_DIRECTORY = join(homedir(), ".config", "react-scan-lens");
const DATABASE_URL = process.env.WORKSPACES_DATABASE_URL ?? "mysql://workspaces:workspaces@127.0.0.1:3350/workspaces";
const SYNC_DELAY_MS = 300;
// Seeds in the repo (packages/workspaces/seeds): what a fresh machine starts with — your agents and preferences.
const SEEDS_DIRECTORY = join(new URL(".", import.meta.url).pathname, "seeds");
const SEEDED_STORES = { "agents.json": "agents.json" };

let pool = null;
const status = { connected: false, lastSync: 0, lastError: "", synced: {} };
export const dbStatus = () => ({ ...status, url: DATABASE_URL.replace(/\/\/[^@]+@/, "//") });

const readJson = (file) => {
  try {
    return JSON.parse(readFileSync(file, "utf8"));
  } catch {
    return undefined;
  }
};
const writeJsonFile = (file, value) => {
  mkdirSync(CONFIG_DIRECTORY, { recursive: true });
  const temporary = `${file}.${process.pid}.db.tmp`;
  writeFileSync(temporary, `${JSON.stringify(value, null, 2)}\n`);
  renameSync(temporary, file);
};
const json = (value) => JSON.stringify(value ?? null);
// mysql2 already returns JSON columns parsed (a stored string comes back as that string), so nothing to undo.
const parse = (value) => value;

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS ws_workspaces (id VARCHAR(64) PRIMARY KEY, position INT NOT NULL DEFAULT 0, name VARCHAR(255), path TEXT, grupo VARCHAR(120), data JSON NOT NULL, updated_at TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3))`,
  `CREATE TABLE IF NOT EXISTS ws_pedidos (id VARCHAR(32) PRIMARY KEY, workspace_id VARCHAR(64) NOT NULL, number INT, title VARCHAR(255), detail TEXT, state VARCHAR(20), source VARCHAR(20), note TEXT, created_at BIGINT, updated_at BIGINT, data JSON NOT NULL, INDEX (workspace_id, state))`,
  `CREATE TABLE IF NOT EXISTS ws_profiles (id VARCHAR(32) PRIMARY KEY, position INT NOT NULL DEFAULT 0, name VARCHAR(120), data JSON NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS ws_agents (id VARCHAR(80) PRIMARY KEY, position INT NOT NULL DEFAULT 0, name VARCHAR(120), data JSON NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS ws_runs (run_id VARCHAR(64) PRIMARY KEY, workspace_id VARCHAR(64), session_id VARCHAR(64), title TEXT, state VARCHAR(20), model VARCHAR(80), source VARCHAR(30), started_at BIGINT, ended_at BIGINT, files INT, lines_added INT, lines_removed INT, cost_usd DECIMAL(12,6), data JSON NOT NULL, INDEX (workspace_id, started_at))`,
  `CREATE TABLE IF NOT EXISTS ws_checkpoints (id VARCHAR(64) PRIMARY KEY, workspace_id VARCHAR(64), session_id VARCHAR(64), sha VARCHAR(64), created_at VARCHAR(40), data JSON NOT NULL, INDEX (workspace_id))`,
  `CREATE TABLE IF NOT EXISTS ws_waitlist (email VARCHAR(191) PRIMARY KEY, position INT NOT NULL DEFAULT 0, created_at VARCHAR(40))`,
  `CREATE TABLE IF NOT EXISTS ws_trash (id BIGINT AUTO_INCREMENT PRIMARY KEY, source VARCHAR(40) NOT NULL, item_id VARCHAR(191) NOT NULL, data JSON NOT NULL, deleted_at TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP(3), INDEX (source, deleted_at))`,
  `CREATE TABLE IF NOT EXISTS ws_tabs (id VARCHAR(32) PRIMARY KEY, url TEXT NOT NULL, title VARCHAR(500), category VARCHAR(60), created_at BIGINT, data JSON NOT NULL, INDEX (category))`,
  `CREATE TABLE IF NOT EXISTS ws_kv (k VARCHAR(191) PRIMARY KEY, v JSON NOT NULL, updated_at TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3))`,
  // Binary files of the config folder (the desktop companion, its sounds, Claude profiles). solo_local marks what
  // may never leave this machine: Mochi and its sounds are licensed for personal use here only.
  `CREATE TABLE IF NOT EXISTS ws_files (path VARCHAR(255) PRIMARY KEY, data LONGBLOB NOT NULL, size BIGINT NOT NULL, sha256 CHAR(64) NOT NULL, mtime BIGINT NOT NULL, solo_local TINYINT(1) NOT NULL DEFAULT 0, updated_at TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3))`,
];

// Replaces a table's rows with a list, in one transaction (rows that disappeared from the file are removed).
// `saved` is what goes to the trash for each removed row: the row's own `data` JSON, or (for a table without one)
// an expression that builds it from the columns.
const replaceRows = async (table, key, rows, { saved = "data" } = {}) => {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const ids = rows.map((row) => row[key]);
    // Nothing leaves a table for good: what disappears from the file goes to ws_trash first, recoverable.
    const [gone] = ids.length
      ? await connection.query(`SELECT ${key} AS item_id, ${saved} AS data FROM ${table} WHERE ${key} NOT IN (?)`, [ids])
      : await connection.query(`SELECT ${key} AS item_id, ${saved} AS data FROM ${table}`);
    for (const row of gone) await connection.query("INSERT INTO ws_trash (source, item_id, data) VALUES (?, ?, ?)", [table, String(row.item_id), JSON.stringify(row.data ?? null)]);
    if (gone.length > 1) console.warn(`[db] ${table}: ${gone.length} filas salieron del archivo; quedaron en ws_trash`);
    if (ids.length) await connection.query(`DELETE FROM ${table} WHERE ${key} NOT IN (?)`, [ids]);
    else await connection.query(`DELETE FROM ${table}`);
    for (const row of rows) {
      const names = Object.keys(row);
      await connection.query(`INSERT INTO ${table} (${names.join(", ")}) VALUES (?) ON DUPLICATE KEY UPDATE ${names.filter((name) => name !== key).map((name) => `${name} = VALUES(${name})`).join(", ")}`, [names.map((name) => row[name])]);
    }
    await connection.commit();
  } catch (error) {
    await connection.rollback().catch(() => {});
    throw error;
  } finally {
    connection.release();
  }
};
// Upserts without removing (the run log file keeps only the last 500; MySQL keeps every run).
const upsertRows = async (table, key, rows) => {
  for (const row of rows) {
    const names = Object.keys(row);
    await pool.query(`INSERT INTO ${table} (${names.join(", ")}) VALUES (?) ON DUPLICATE KEY UPDATE ${names.filter((name) => name !== key).map((name) => `${name} = VALUES(${name})`).join(", ")}`, [names.map((name) => row[name])]);
  }
};
const setKv = (k, v) => pool.query("INSERT INTO ws_kv (k, v) VALUES (?, ?) ON DUPLICATE KEY UPDATE v = VALUES(v)", [k, json(v)]);
const getKv = async (k) => {
  const [rows] = await pool.query("SELECT v FROM ws_kv WHERE k = ?", [k]);
  return rows.length ? parse(rows[0].v) : undefined;
};

// Each JSON file: how it becomes rows (save) and how the rows become the file again (load).
const STORES = {
  "workspaces.json": {
    save: (list) => replaceRows("ws_workspaces", "id", (list ?? []).map((workspace, position) => ({ id: workspace.id, position, name: workspace.name ?? null, path: workspace.path ?? null, grupo: workspace.group ?? null, data: json(workspace) }))),
    load: async () => {
      const [rows] = await pool.query("SELECT data FROM ws_workspaces ORDER BY position");
      return rows.length ? rows.map((row) => parse(row.data)) : undefined;
    },
  },
  "pedidos.json": {
    save: async (all) => {
      const rows = [];
      for (const [key, value] of Object.entries(all ?? {})) {
        if (key.endsWith(":last")) await setKv(`pedidos:${key}`, value);
        else for (const pedido of value ?? []) rows.push({ id: pedido.id, workspace_id: key, number: pedido.number ?? null, title: pedido.title ?? null, detail: pedido.detail ?? null, state: pedido.state ?? null, source: pedido.source ?? null, note: pedido.note ?? null, created_at: pedido.createdAt ?? null, updated_at: pedido.updatedAt ?? null, data: json(pedido) });
      }
      await replaceRows("ws_pedidos", "id", rows);
    },
    load: async () => {
      const [rows] = await pool.query("SELECT workspace_id, data FROM ws_pedidos ORDER BY workspace_id, created_at");
      const [counters] = await pool.query("SELECT k, v FROM ws_kv WHERE k LIKE 'pedidos:%'");
      if (!rows.length && !counters.length) return undefined;
      const all = {};
      for (const row of rows) (all[row.workspace_id] ??= []).push(parse(row.data));
      for (const counter of counters) all[counter.k.slice("pedidos:".length)] = parse(counter.v);
      return all;
    },
  },
  "profiles.json": {
    save: async (store) => {
      await setKv("profiles:activeId", store?.activeId ?? "principal");
      await replaceRows("ws_profiles", "id", (store?.profiles ?? []).map((profile, position) => ({ id: profile.id, position, name: profile.name ?? null, data: json(profile) })));
    },
    load: async () => {
      const [rows] = await pool.query("SELECT data FROM ws_profiles ORDER BY position");
      const activeId = await getKv("profiles:activeId");
      return rows.length || activeId ? { activeId: activeId ?? "principal", profiles: rows.map((row) => parse(row.data)) } : undefined;
    },
  },
  "agents.json": {
    save: (list) => replaceRows("ws_agents", "id", (list ?? []).map((agent, position) => ({ id: agent.id, position, name: agent.name ?? null, data: json(agent) }))),
    load: async () => {
      const [rows] = await pool.query("SELECT data FROM ws_agents ORDER BY position");
      return rows.length ? rows.map((row) => parse(row.data)) : undefined;
    },
  },
  "run-log.json": {
    save: (list) => upsertRows("ws_runs", "run_id", (list ?? []).filter((run) => run.runId).map((run) => ({ run_id: run.runId, workspace_id: run.workspaceId ?? null, session_id: run.sessionId ?? null, title: run.title ?? null, state: run.state ?? null, model: run.model ?? null, source: run.source ?? null, started_at: run.startedAt ?? null, ended_at: run.endedAt ?? null, files: run.files ?? null, lines_added: run.add ?? null, lines_removed: run.del ?? null, cost_usd: run.costUsd ?? null, data: json(run) }))),
    load: async () => {
      const [rows] = await pool.query("SELECT data FROM (SELECT data, started_at FROM ws_runs ORDER BY started_at DESC LIMIT 500) recent ORDER BY started_at");
      return rows.length ? rows.map((row) => parse(row.data)) : undefined;
    },
  },
  "checkpoints.json": {
    save: (list) => upsertRows("ws_checkpoints", "id", (list ?? []).filter((checkpoint) => checkpoint.id).map((checkpoint) => ({ id: checkpoint.id, workspace_id: checkpoint.workspaceId ?? null, session_id: checkpoint.sessionId ?? null, sha: checkpoint.sha ?? null, created_at: checkpoint.createdAt ?? null, data: json(checkpoint) }))),
    load: async () => {
      const [rows] = await pool.query("SELECT data FROM (SELECT data, created_at FROM ws_checkpoints ORDER BY created_at DESC LIMIT 200) recent ORDER BY created_at");
      return rows.length ? rows.map((row) => parse(row.data)) : undefined;
    },
  },
};
STORES["tabs.json"] = {
  save: (list) => replaceRows("ws_tabs", "id", (list ?? []).map((tab) => ({ id: tab.id, url: tab.url, title: String(tab.title ?? "").slice(0, 500), category: tab.category || null, created_at: tab.createdAt ?? null, data: json(tab) }))),
  load: async () => {
    const [rows] = await pool.query("SELECT data FROM ws_tabs ORDER BY created_at");
    return rows.length ? rows.map((row) => parse(row.data)) : undefined;
  },
};
STORES["waitlist.json"] = {
  save: (list) =>
    replaceRows(
      "ws_waitlist",
      "email",
      (list ?? []).map((entry, index) => ({ email: entry.email, position: index + 1, created_at: entry.at ?? null })),
      { saved: "JSON_OBJECT('email', email, 'position', position, 'created_at', created_at)" },
    ),
  load: async () => {
    const [rows] = await pool.query("SELECT email, created_at FROM ws_waitlist ORDER BY position");
    return rows.length ? rows.map((row) => ({ email: row.email, at: row.created_at })) : undefined;
  },
};
// Whole documents for the files without a table of their own.
// Agent versions, the Mentor's suggestions and comments, and its config + last report go the same way (its read cursor
// stays local: the transcripts it points into are this machine's).
for (const name of ["board.json", "workspaces-settings.json", "credentials.json", "agent-versions.json", "agent-suggestions.json", "agent-comments.json", "mentor.json"]) {
  STORES[name] = { save: (value) => setKv(`file:${name}`, value), load: () => getKv(`file:${name}`) };
}

const syncTimers = new Map();
const lastPushed = new Map();
const pushFile = async (name) => {
  const file = join(CONFIG_DIRECTORY, name);
  const value = readJson(file);
  if (value === undefined || !pool) return;
  const text = JSON.stringify(value);
  if (lastPushed.get(name) === text) return;
  try {
    await STORES[name].save(value);
    lastPushed.set(name, text);
    await setKv(`synced:${name}`, Date.now());
    Object.assign(status, { connected: true, lastSync: Date.now(), lastError: "" });
    status.synced[name] = Date.now();
  } catch (error) {
    Object.assign(status, { connected: false, lastError: error.message });
  }
};
const schedulePush = (name) => {
  clearTimeout(syncTimers.get(name));
  syncTimers.set(name, setTimeout(() => void pushFile(name), SYNC_DELAY_MS));
};

// ── Binary files: same rule as the JSON stores (a missing file comes back from MySQL, a newer one goes up). ──
// Paths are relative to the config folder. Single files plus whole folders, walked recursively.
const BINARY_FILES = ["companion.mjs", "build-companion.mjs"];
const BINARY_FOLDERS = ["companion-sounds", "claude-profiles"];
// The companion is built from Coucou's licensed assets: kept in this machine's MySQL, never synced elsewhere.
const LOCAL_ONLY = /^(companion\.mjs|build-companion\.mjs|companion-sounds\/)/;
// Composer attachments live outside the config folder; in ws_files they go under "adjuntos/<name>".
const UPLOADS_DIRECTORY = join(homedir(), ".cache", "react-scan-lens", "workspaces-adjuntos");
const UPLOAD_PREFIX = "adjuntos/";
const fileFor = (path) => (path.startsWith(UPLOAD_PREFIX) ? join(UPLOADS_DIRECTORY, path.slice(UPLOAD_PREFIX.length)) : join(CONFIG_DIRECTORY, path));
const sha = (buffer) => createHash("sha256").update(buffer).digest("hex");
const walk = (folder) => {
  const out = [];
  for (const entry of readdirSync(join(CONFIG_DIRECTORY, folder), { withFileTypes: true })) {
    const path = `${folder}/${entry.name}`;
    if (entry.isDirectory()) out.push(...walk(path));
    else if (entry.isFile()) out.push(path);
  }
  return out;
};
const binaryPathsOnDisk = () => [
  ...BINARY_FILES.filter((name) => existsSync(join(CONFIG_DIRECTORY, name))),
  ...BINARY_FOLDERS.flatMap((folder) => (existsSync(join(CONFIG_DIRECTORY, folder)) ? walk(folder) : [])),
  ...(existsSync(UPLOADS_DIRECTORY) ? readdirSync(UPLOADS_DIRECTORY).filter((name) => !name.includes(".tmp")).map((name) => `${UPLOAD_PREFIX}${name}`) : []),
];
const pushedBinary = new Map();
const pushBinary = async (path) => {
  const file = fileFor(path);
  if (!pool || !existsSync(file)) return;
  try {
    const data = readFileSync(file);
    const hash = sha(data);
    if (pushedBinary.get(path) === hash) return;
    await pool.query(
      "INSERT INTO ws_files (path, data, size, sha256, mtime, solo_local) VALUES (?, ?, ?, ?, ?, ?) ON DUPLICATE KEY UPDATE data = VALUES(data), size = VALUES(size), sha256 = VALUES(sha256), mtime = VALUES(mtime), solo_local = VALUES(solo_local)",
      [path, data, data.length, hash, Math.round(statSync(file).mtimeMs), LOCAL_ONLY.test(path) ? 1 : 0],
    );
    pushedBinary.set(path, hash);
    status.synced[`files:${path.split("/")[0]}`] = Date.now();
  } catch (error) {
    Object.assign(status, { lastError: error.message });
  }
};
const binaryTimers = new Map();
const scheduleBinary = (path) => {
  clearTimeout(binaryTimers.get(path));
  binaryTimers.set(path, setTimeout(() => void pushBinary(path), SYNC_DELAY_MS));
};
const syncBinaryFiles = async () => {
  const [rows] = await pool.query("SELECT path, sha256, mtime FROM ws_files");
  const stored = new Map(rows.map((row) => [row.path, row]));
  // Missing on disk: restored from MySQL, with its original date.
  for (const [path, row] of stored) {
    const file = fileFor(path);
    if (existsSync(file)) continue;
    const [[full]] = await pool.query("SELECT data FROM ws_files WHERE path = ?", [path]);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, full.data);
    utimesSync(file, new Date(Number(row.mtime)), new Date(Number(row.mtime)));
    pushedBinary.set(path, row.sha256);
    console.log(`[db] ${path} restaurado desde MySQL`);
  }
  // On disk and new or changed: up it goes (the hash decides, not the date).
  for (const path of binaryPathsOnDisk()) {
    const hash = sha(readFileSync(fileFor(path)));
    if (stored.get(path)?.sha256 === hash) pushedBinary.set(path, hash);
    else await pushBinary(path);
  }
  // A new attachment (the upload streams to disk) reaches MySQL once it stops changing.
  mkdirSync(UPLOADS_DIRECTORY, { recursive: true });
  watch(UPLOADS_DIRECTORY, (event, name) => {
    if (name && !name.includes(".tmp") && existsSync(join(UPLOADS_DIRECTORY, name))) scheduleBinary(`${UPLOAD_PREFIX}${name}`);
  });
  // Folders are watched too, so a new sound or profile file reaches MySQL on its own.
  for (const folder of BINARY_FOLDERS) {
    mkdirSync(join(CONFIG_DIRECTORY, folder), { recursive: true });
    watch(join(CONFIG_DIRECTORY, folder), { recursive: true }, (event, name) => {
      if (name && existsSync(join(CONFIG_DIRECTORY, folder, name)) && statSync(join(CONFIG_DIRECTORY, folder, name)).isFile()) scheduleBinary(relative(CONFIG_DIRECTORY, join(CONFIG_DIRECTORY, folder, name)));
    });
  }
};

// At start: connect, create the tables, and reconcile each file with MySQL (the newer side wins; a missing file is
// restored, a store MySQL doesn't have yet is imported). Then watch the folder and push every change.
export const initDatabase = async () => {
  try {
    pool = mysql.createPool({ uri: DATABASE_URL, connectionLimit: 4, charset: "utf8mb4", supportBigNumbers: true });
    for (const statement of SCHEMA) await pool.query(statement);
    status.connected = true;
  } catch (error) {
    Object.assign(status, { connected: false, lastError: error.message });
    console.error(`[db] MySQL no responde (${error.message}); sigo con los archivos y reintento en 30 s`);
    pool = null;
    setTimeout(() => void initDatabase(), 30000);
    return status;
  }
  for (const name of Object.keys(STORES)) {
    const file = join(CONFIG_DIRECTORY, name);
    const fileExists = existsSync(file);
    const syncedAt = (await getKv(`synced:${name}`).catch(() => undefined)) ?? 0;
    const fileTime = fileExists ? statSync(file).mtimeMs : 0;
    const stored = await STORES[name].load().catch(() => undefined);
    if (stored === undefined) {
      // Nothing in MySQL nor on disk: start from the repo's seed when there is one (a fresh machine).
      if (!fileExists && SEEDED_STORES[name] && existsSync(join(SEEDS_DIRECTORY, SEEDED_STORES[name]))) {
        writeJsonFile(file, readJson(join(SEEDS_DIRECTORY, SEEDED_STORES[name])));
        console.log(`[db] ${name} sembrado desde seeds/`);
      }
      if (existsSync(file)) await pushFile(name);
    } else if (!fileExists || fileTime <= syncedAt) {
      // MySQL has the latest: the file is rewritten from it (only if different).
      if (JSON.stringify(readJson(file)) !== JSON.stringify(stored)) writeJsonFile(file, stored);
      lastPushed.set(name, JSON.stringify(stored));
      status.synced[name] = Date.now();
    } else await pushFile(name);
  }
  mkdirSync(CONFIG_DIRECTORY, { recursive: true });
  watch(CONFIG_DIRECTORY, (event, name) => {
    if (name && STORES[name]) schedulePush(name);
    if (name && BINARY_FILES.includes(name)) scheduleBinary(name);
  });
  await syncBinaryFiles().catch((error) => console.error(`[db] archivos binarios: ${error.message}`));
  status.lastSync = Date.now();
  console.log(`[db] MySQL conectado: ${Object.keys(status.synced).length} almacenes sincronizados`);
  return status;
};

// The browser's preferences (appearance, music, water…), backed up in ws_kv under "prefs:<key>".
// With nothing saved yet (a fresh machine), the repo's seeds/prefs.json is the starting point.
// They're also kept in prefs.json, so they survive without MySQL and sync between PCs (sync.mjs); that file is the
// freshest copy, since every change lands there first.
const PREFS_FILE = join(CONFIG_DIRECTORY, "prefs.json");
const seedPrefs = () => readJson(join(SEEDS_DIRECTORY, "prefs.json")) ?? {};
export const readPrefs = async () => {
  const local = readJson(PREFS_FILE) ?? {};
  if (!pool) return { ...seedPrefs(), ...local };
  const [rows] = await pool.query("SELECT k, v FROM ws_kv WHERE k LIKE 'prefs:%'");
  return { ...seedPrefs(), ...Object.fromEntries(rows.map((row) => [row.k.slice("prefs:".length), parse(row.v)])), ...local };
};
// "Guardar como seeds": writes your current agents and preferences into the repo's seeds folder.
export const PREFS_NOT_SEEDED = /^lens-ws-(last-seen|current|seen-sessions|view|surface|open-surfaces|session-tabs|history|stash|water|video|dev-width|collapsed-groups|sessions-collapsed|settings-section|checklist-.*|prefs-.*)$/;
export const exportSeeds = async () => {
  mkdirSync(SEEDS_DIRECTORY, { recursive: true });
  const agents = readJson(join(CONFIG_DIRECTORY, "agents.json")) ?? [];
  writeFileSync(join(SEEDS_DIRECTORY, "agents.json"), `${JSON.stringify(agents, null, 2)}\n`);
  const prefs = Object.fromEntries(Object.entries(await readPrefs()).filter(([key]) => !PREFS_NOT_SEEDED.test(key)));
  writeFileSync(join(SEEDS_DIRECTORY, "prefs.json"), `${JSON.stringify(prefs, null, 2)}\n`);
  return { agents: agents.length, prefs: Object.keys(prefs).length, folder: SEEDS_DIRECTORY };
};
// What this PC's prefs.json holds for the keys shared between PCs: a browser applies it on every load, so a tab
// opened with old values never sends them back over newer ones that came from another PC.
export const readSyncedPrefs = () => Object.fromEntries(Object.entries(readJson(PREFS_FILE) ?? {}).filter(([key]) => !PREFS_NOT_SEEDED.test(key)));
export const writePrefs = async (prefs) => {
  const valid = Object.entries(prefs ?? {}).filter(([key]) => /^lens-ws-[\w-]+$/.test(key));
  if (valid.length) writeJsonFile(PREFS_FILE, { ...(readJson(PREFS_FILE) ?? {}), ...Object.fromEntries(valid) });
  if (pool) for (const [key, value] of valid) await setKv(`prefs:${key}`, value);
};
// Counts per table, for the status in Ajustes.
export const dbCounts = async () => {
  if (!pool) return null;
  const tables = ["ws_workspaces", "ws_pedidos", "ws_profiles", "ws_agents", "ws_runs", "ws_checkpoints", "ws_waitlist", "ws_kv"];
  const counts = {};
  for (const table of tables) counts[table] = (await pool.query(`SELECT COUNT(*) AS n FROM ${table}`))[0][0].n;
  return counts;
};

// The trash: what left each table lately (newest first), and putting an item back into its JSON file.
export const listTrash = async (limit = 50) => {
  if (!pool) return [];
  const [rows] = await pool.query("SELECT id, source, item_id, data, deleted_at FROM ws_trash ORDER BY id DESC LIMIT ?", [limit]);
  return rows.map((row) => ({ id: row.id, source: row.source, itemId: row.item_id, name: row.data?.name ?? row.data?.title ?? row.item_id, deletedAt: row.deleted_at }));
};

// Deleting an attachment from the Adjuntos view removes its copy in MySQL too (it would come back at the next start).
export const forgetUpload = async (name) => {
  pushedBinary.delete(`${UPLOAD_PREFIX}${name}`);
  if (pool) await pool.query("DELETE FROM ws_files WHERE path = ?", [`${UPLOAD_PREFIX}${name}`]);
};
export const uploadsInDatabase = async () => {
  if (!pool) return null;
  const [rows] = await pool.query("SELECT path FROM ws_files WHERE path LIKE 'adjuntos/%'");
  return new Set(rows.map((row) => row.path.slice(UPLOAD_PREFIX.length)));
};
