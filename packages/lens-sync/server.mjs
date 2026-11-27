#!/usr/bin/env node
// Lens Sync: the backend that keeps Workspaces the same on every PC. Each PC works on its own files and pushes what
// changed (one record per agent, note, profile, pedido, preference…); this server keeps the latest version of each
// record in MySQL and hands every PC whatever changed since it last asked. The newest edit of a record wins (ties go
// to the device id). Files (attachments) are kept by their SHA-256, so the same file is never stored twice: in a
// Cloudflare R2 bucket with R2_* set, on disk otherwise (blobs.mjs).
//
// Accounts: email + password (scrypt). There's no sign-up: accounts are made here, from the command line. Logging in
// from a PC creates a session for that PC (a device with its own token, which can be closed from any other PC); only
// the token's hash is stored. Every record belongs to an account.
//
//   node server.mjs                             serve (LENS_SYNC_PORT, default 8090)
//   node server.mjs add-user correo@x.com       create the account (prints a temporary password to change in the app)
//   node server.mjs reset-password correo@x.com new temporary password
//   node server.mjs users | devices             list them
import { createHash, randomBytes, randomUUID, scrypt, timingSafeEqual } from "node:crypto";
import { createWriteStream, mkdirSync, renameSync, rmSync } from "node:fs";
import { createServer } from "node:http";
import { join } from "node:path";
import { promisify } from "node:util";
import mysql from "mysql2/promise";
import { createMysqlPushStore, createPush, PUSH_TOKENS_TABLE } from "./push.mjs";
import { createRelay } from "./relay.mjs";
import { createBlobStore, createShareFiles } from "./blobs.mjs";
import { createLinks, LINKS_SCHEMA } from "./links.mjs";
import { ARTEFACTOS_SCHEMA, createArtefactos } from "./artefactos.mjs";

const PORT = Number(process.env.LENS_SYNC_PORT ?? 8090);
const HOST = process.env.LENS_SYNC_HOST ?? "0.0.0.0";
const DATABASE_URL = process.env.LENS_SYNC_DATABASE_URL ?? "mysql://lens_sync:lens_sync@127.0.0.1:3351/lens_sync";
const BLOBS_DIRECTORY = process.env.LENS_SYNC_BLOBS ?? join(process.cwd(), "blobs");
const MAX_JSON_BYTES = 32 * 1024 * 1024;
const MAX_SHARE_BYTES = 512 * 1024;
const MAX_SHARE_MS = 30 * 24 * 60 * 60 * 1000;
// Enviar: a file in a share link (already encrypted), how long its download ticket lasts after opening, and how long
// a dead link's file waits before it goes (so the last opener can still download it).
const MAX_SHARE_FILE_BYTES = 200 * 1024 * 1024;
const SHARE_TICKET_MS = 15 * 60 * 1000;
const SHARE_FILE_GRACE_MS = 60 * 60 * 1000;
const SHARE_KINDS = new Set(["env", "text", "url", "secret", "file"]);
const SHARE_ID = /^[A-Za-z0-9_-]{22}$/;
const MAX_BLOB_BYTES = 2 * 1024 * 1024 * 1024;
const PULL_PAGE = 500;
const CONNECT_RETRIES = 30;
const CONNECT_RETRY_MS = 2000;
const LOGIN_FAILURES_ALLOWED = 8;
const LOGIN_WINDOW_MS = 15 * 60_000;
const MIN_PASSWORD_LENGTH = 10;
const scryptAsync = promisify(scrypt);

// Records are kept as text, not as a JSON column: MySQL reorders the keys of JSON values, and a record has to come back
// exactly as it went up (the clients compare hashes).
const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS users (id VARCHAR(16) PRIMARY KEY, email VARCHAR(191) NOT NULL UNIQUE, password_hash VARCHAR(200) NOT NULL, created_at BIGINT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS devices (id VARCHAR(16) PRIMARY KEY, name VARCHAR(120) NOT NULL, token_hash CHAR(64) NOT NULL UNIQUE, created_at BIGINT NOT NULL, last_seen BIGINT NULL, revoked TINYINT(1) NOT NULL DEFAULT 0)`,
  `CREATE TABLE IF NOT EXISTS records (store VARCHAR(80) NOT NULL, id VARCHAR(300) NOT NULL, data LONGTEXT NULL, deleted TINYINT(1) NOT NULL DEFAULT 0, updated_at BIGINT NOT NULL, device VARCHAR(16) NOT NULL, seq BIGINT NOT NULL, PRIMARY KEY (store, id), INDEX records_seq (seq))`,
  `CREATE TABLE IF NOT EXISTS blobs (sha256 CHAR(64) PRIMARY KEY, size BIGINT NOT NULL, created_at BIGINT NOT NULL, device VARCHAR(16) NULL)`,
  // Share links (Mis envs → Compartir): only ciphertext; the key travels in the link's #fragment, never here.
  `CREATE TABLE IF NOT EXISTS shares (id VARCHAR(32) PRIMARY KEY, user_id VARCHAR(16) NOT NULL, name VARCHAR(300) NOT NULL, data MEDIUMTEXT NOT NULL, created_at BIGINT NOT NULL, expires_at BIGINT NOT NULL, max_views INT NULL, views INT NOT NULL DEFAULT 0, revoked TINYINT(1) NOT NULL DEFAULT 0, INDEX shares_user (user_id))`,
  // The iOS app's APNs tokens (push.mjs): its device token for alerts, and one per Live Activity.
  PUSH_TOKENS_TABLE,
  // Links (links.mjs): short links and their clicks.
  ...LINKS_SCHEMA,
  ...ARTEFACTOS_SCHEMA,
];

const blobStore = createBlobStore(BLOBS_DIRECTORY);
const shareFiles = createShareFiles(join(BLOBS_DIRECTORY, "envios"));
console.log(`Archivos: ${blobStore.kind === "r2" ? "en R2" : `en disco (${BLOBS_DIRECTORY})`}`);
const pool = mysql.createPool({ uri: DATABASE_URL, connectionLimit: 8, charset: "utf8mb4", supportBigNumbers: true, bigNumberStrings: false });
const hasColumn = async (table, column) => Boolean((await pool.query("SELECT 1 FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = ? AND column_name = ?", [table, column]))[0].length);
// Before accounts existed, devices and records had no owner: they get a user_id column (empty until the first account
// is created, which adopts them) and records are keyed by account.
const migrate = async () => {
  if (!(await hasColumn("devices", "user_id"))) await pool.query("ALTER TABLE devices ADD COLUMN user_id VARCHAR(16) NOT NULL DEFAULT '' AFTER id, ADD INDEX devices_user (user_id)");
  // Enviar: what kind of thing it is, an optional password, how long it stays visible once open and its file.
  if (!(await hasColumn("shares", "kind")))
    await pool.query(
      "ALTER TABLE shares ADD COLUMN kind VARCHAR(16) NOT NULL DEFAULT 'env', ADD COLUMN password_hash VARCHAR(200) NULL, ADD COLUMN view_seconds INT NULL, ADD COLUMN file_size BIGINT NULL, ADD COLUMN opened_at BIGINT NULL",
    );
  if (!(await hasColumn("records", "user_id"))) await pool.query("ALTER TABLE records ADD COLUMN user_id VARCHAR(16) NOT NULL DEFAULT '' FIRST, DROP PRIMARY KEY, ADD PRIMARY KEY (user_id, store, id)");
};
// MySQL may still be starting when the container comes up.
const connect = async () => {
  for (let attempt = 1; ; attempt += 1) {
    try {
      for (const statement of SCHEMA) await pool.query(statement);
      await migrate();
      return;
    } catch (error) {
      if (attempt >= CONNECT_RETRIES) throw error;
      console.log(`MySQL todavía no responde (${error.code ?? error.message}); reintento ${attempt}/${CONNECT_RETRIES}`);
      await new Promise((resolveWait) => setTimeout(resolveWait, CONNECT_RETRY_MS));
    }
  }
};

// ── Accounts & devices ───────────────────────────────────────────────────────────────────────────

const hashPassword = async (password) => {
  const salt = randomBytes(16);
  const key = await scryptAsync(password, salt, 64);
  return `scrypt$${salt.toString("base64")}$${key.toString("base64")}`;
};
const verifyPassword = async (password, stored) => {
  const [scheme, salt, expected] = String(stored).split("$");
  if (scheme !== "scrypt" || !salt || !expected) return false;
  const key = await scryptAsync(String(password), Buffer.from(salt, "base64"), 64);
  return timingSafeEqual(key, Buffer.from(expected, "base64"));
};
const temporaryPassword = () => randomBytes(12).toString("base64url");
const normalizeEmail = (email) => String(email ?? "").trim().toLowerCase();

const hashToken = (token) => createHash("sha256").update(token).digest("hex");
const createDevice = async (userId, name) => {
  const token = `ls_${randomBytes(24).toString("base64url")}`;
  const id = randomUUID().slice(0, 8);
  await pool.query("INSERT INTO devices (id, user_id, name, token_hash, created_at) VALUES (?, ?, ?, ?, ?)", [id, userId, String(name).slice(0, 120), hashToken(token), Date.now()]);
  return { id, name, token };
};

// Códigos del login web: de un solo uso y por 2 minutos.
const WEB_LOGIN_CODE_MS = 2 * 60_000;
const webLoginCodes = new Map();
setInterval(() => {
  for (const [code, entry] of webLoginCodes) if (entry.expiresAt < Date.now()) webLoginCodes.delete(code);
}, 60_000).unref();
const loopbackRedirect = (value) => {
  try {
    const target = new URL(String(value ?? ""));
    return target.protocol === "http:" && ["127.0.0.1", "localhost", "[::1]"].includes(target.hostname) ? target : null;
  } catch {
    return null;
  }
};

// Códigos para que el teléfono entre a la cuenta sin contraseña: una PC con sesión pide uno y lo muestra como QR; el
// teléfono lo canjea por su propia sesión (un dispositivo más, que se cierra como cualquier otro). Un solo uso, 2 minutos.
const PHONE_CODE_MS = 2 * 60_000;
const phoneCodes = new Map();
setInterval(() => {
  for (const [code, entry] of phoneCodes) if (entry.expiresAt < Date.now()) phoneCodes.delete(code);
}, 60_000).unref();

// Login attempts per address: after too many failures in a window, that address waits.
const loginFailures = new Map();
const isLockedOut = (address) => {
  const failures = (loginFailures.get(address) ?? []).filter((at) => Date.now() - at < LOGIN_WINDOW_MS);
  loginFailures.set(address, failures);
  return failures.length >= LOGIN_FAILURES_ALLOWED;
};
const noteFailure = (address) => loginFailures.set(address, [...(loginFailures.get(address) ?? []), Date.now()]);
// The API is only reachable through nginx on the same host, so the client's address is nginx's X-Forwarded-For.
const clientAddress = (request) => String(request.headers["x-forwarded-for"] ?? request.socket.remoteAddress ?? "").split(",")[0].trim();

// ── Records ──────────────────────────────────────────────────────────────────────────────────────

// A change wins over what's stored when it's newer; on the same millisecond the higher device id wins, so the server
// and every client agree on one order.
const isNewer = (incoming, stored) => !stored || incoming.updatedAt > Number(stored.updated_at) || (incoming.updatedAt === Number(stored.updated_at) && incoming.device > stored.device);

// Pushes run one at a time, so seq grows without gaps or reorderings and a pull never skips a change.
let lastSeq = 0;
let pushQueue = Promise.resolve();
const push = (device, changes) => {
  const run = pushQueue.then(async () => {
    const accepted = [];
    const rejected = [];
    const connection = await pool.getConnection();
    let seq = lastSeq;
    try {
      await connection.beginTransaction();
      for (const change of changes) {
        const store = String(change.store ?? "");
        const id = String(change.id ?? "");
        const updatedAt = Number(change.updatedAt);
        if (!store || !id || !Number.isFinite(updatedAt) || store.length > 80 || id.length > 300) continue;
        const [[stored]] = await connection.query("SELECT updated_at, device, data, deleted FROM records WHERE user_id = ? AND store = ? AND id = ? FOR UPDATE", [device.user_id, store, id]);
        if (!isNewer({ updatedAt, device: device.id }, stored)) {
          rejected.push({ store, id, updatedAt: Number(stored.updated_at), device: stored.device, deleted: Boolean(stored.deleted), data: stored.data === null ? null : JSON.parse(stored.data) });
          continue;
        }
        seq += 1;
        await connection.query(
          "INSERT INTO records (user_id, store, id, data, deleted, updated_at, device, seq) VALUES (?, ?, ?, ?, ?, ?, ?, ?) ON DUPLICATE KEY UPDATE data = VALUES(data), deleted = VALUES(deleted), updated_at = VALUES(updated_at), device = VALUES(device), seq = VALUES(seq)",
          [device.user_id, store, id, change.deleted ? null : JSON.stringify(change.data ?? null), change.deleted ? 1 : 0, updatedAt, device.id, seq],
        );
        accepted.push({ store, id, seq });
      }
      await connection.commit();
      lastSeq = seq;
    } catch (error) {
      await connection.rollback().catch(() => {});
      throw error;
    } finally {
      connection.release();
    }
    return { accepted, rejected, cursor: lastSeq };
  });
  pushQueue = run.catch(() => {});
  return run;
};

// ── HTTP ─────────────────────────────────────────────────────────────────────────────────────────

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}
const sendJson = (response, status, body) => {
  response.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
  response.end(JSON.stringify(body));
};
const readJson = (request) =>
  new Promise((resolveBody, rejectBody) => {
    const chunks = [];
    let size = 0;
    request.on("data", (chunk) => {
      size += chunk.length;
      if (size > MAX_JSON_BYTES) {
        rejectBody(new HttpError(413, "Demasiado grande"));
        request.destroy();
        return;
      }
      chunks.push(chunk);
    });
    request.on("end", () => {
      try {
        resolveBody(chunks.length ? JSON.parse(Buffer.concat(chunks).toString("utf8")) : {});
      } catch {
        rejectBody(new HttpError(400, "JSON inválido"));
      }
    });
    request.on("error", rejectBody);
  });
const authenticate = async (request) => {
  const token = /^Bearer\s+(\S+)$/i.exec(request.headers.authorization ?? "")?.[1];
  const [[device]] = token
    ? await pool.query("SELECT devices.id, devices.user_id, devices.name, devices.revoked, users.email FROM devices JOIN users ON users.id = devices.user_id WHERE devices.token_hash = ?", [hashToken(token)])
    : [[]];
  if (!device || device.revoked) throw new HttpError(401, "La sesión de esta PC se cerró: vuelve a iniciar sesión");
  void pool.query("UPDATE devices SET last_seen = ? WHERE id = ?", [Date.now(), device.id]);
  return device;
};
// With R2 the row is enough (it's only written once the file is up): asking R2 about every hash would make a big
// «which are missing» check slow. On disk, the file has to be there too.
const hasBlob = async (hash) => Boolean((await pool.query("SELECT 1 FROM blobs WHERE sha256 = ?", [hash]))[0].length) && (blobStore.kind === "r2" || (await blobStore.exists(hash)));

// Streams an upload to disk while hashing it; it only lands under its name if the hash matches the URL.
const receiveBlob = (request, hash) =>
  new Promise((resolveBlob, rejectBlob) => {
    const target = blobStore.diskPath(hash);
    mkdirSync(blobStore.folder(hash), { recursive: true });
    const partial = `${target}.${process.pid}.${Date.now()}.part`;
    const output = createWriteStream(partial);
    const hasher = createHash("sha256");
    let size = 0;
    let failed = false;
    const fail = (error) => {
      if (failed) return;
      failed = true;
      output.destroy();
      rmSync(partial, { force: true });
      rejectBlob(error);
    };
    request.on("data", (chunk) => {
      size += chunk.length;
      if (size > MAX_BLOB_BYTES) {
        request.destroy();
        return fail(new HttpError(413, "Archivo demasiado grande"));
      }
      hasher.update(chunk);
    });
    request.on("aborted", () => fail(new HttpError(400, "Se cortó la subida")));
    output.on("error", fail);
    output.on("finish", () => {
      if (failed) return;
      if (hasher.digest("hex") !== hash) return fail(new HttpError(400, "El contenido no coincide con su hash"));
      renameSync(partial, target);
      resolveBlob(size);
    });
    request.pipe(output);
  });

// Download tickets handed out when a link with a file is opened (id → until), and the sweep that drops the files of
// dead links once their grace hour is over.
const shareTickets = new Map();
setInterval(async () => {
  for (const [ticket, entry] of shareTickets) if (entry.until < Date.now()) shareTickets.delete(ticket);
  try {
    const now = Date.now();
    const [dead] = await pool.query(
      "SELECT id FROM shares WHERE file_size IS NOT NULL AND (revoked = 1 OR expires_at < ? OR (max_views IS NOT NULL AND views >= max_views AND opened_at < ?))",
      [now - SHARE_FILE_GRACE_MS, now - SHARE_FILE_GRACE_MS],
    );
    for (const row of dead) {
      await shareFiles.remove(row.id);
      await pool.query("UPDATE shares SET file_size = NULL WHERE id = ?", [row.id]);
    }
  } catch (error) {
    console.error("Limpieza de envíos:", error.message);
  }
}, 10 * 60_000).unref();

let relay = null;
const links = createLinks({ pool, HttpError, sendJson, readJson, hashPassword, verifyPassword, clientAddress, isLockedOut, noteFailure });
const artefactos = createArtefactos({ pool, HttpError, sendJson, readJson });
let notifications = null;

const route = async (request, response) => {
  const url = new URL(request.url ?? "/", "http://localhost");
  const method = request.method ?? "GET";
  const parts = url.pathname.split("/").filter(Boolean);
  // A short link (public): nginx sends /l/ here as it comes.
  if (parts[0] === "l" && parts.length === 2 && ["GET", "HEAD", "POST"].includes(method)) return links.open(request, response, parts[1]);
  // A published artefacto (public, sandboxed): nginx sends /a/ here as it comes.
  if (parts[0] === "a" && parts.length === 2 && ["GET", "HEAD"].includes(method)) return artefactos.open(request, response, parts[1]);
  if (parts[0] !== "v1") throw new HttpError(404, "No existe");

  if (parts[1] === "health" && method === "GET") return sendJson(response, 200, { ok: true });

  // Opening a share link (public: whoever has the link). Each open counts a view; past its date, its views or revoked,
  // it's gone. The server only returns ciphertext: the key is in the link's #fragment, which browsers don't send.
  // «peek» says what it is and whether it asks for a password without spending a view; a wrong password doesn't
  // spend one either, and too many wrong ones lock that address out for a while.
  if (parts[1] === "shares" && parts[2] && ["open", "peek"].includes(parts[3]) && method === "POST") {
    const gone = new HttpError(404, "Este link no existe o ya venció");
    if (!SHARE_ID.test(parts[2])) throw gone;
    const alive = "id = ? AND revoked = 0 AND expires_at > ? AND (max_views IS NULL OR views < max_views)";
    const [[found]] = await pool.query(`SELECT kind, password_hash, view_seconds, file_size FROM shares WHERE ${alive}`, [parts[2], Date.now()]);
    if (!found) throw gone;
    if (parts[3] === "peek") return sendJson(response, 200, { kind: found.kind, needsPassword: Boolean(found.password_hash), viewSeconds: found.view_seconds, fileSize: found.file_size === null ? null : Number(found.file_size) });
    if (found.password_hash) {
      const address = clientAddress(request);
      if (isLockedOut(address)) throw new HttpError(429, "Demasiados intentos. Espera unos minutos.");
      const { password } = await readJson(request);
      if (!(await verifyPassword(String(password ?? ""), found.password_hash))) {
        noteFailure(address);
        throw new HttpError(403, password ? "Esa contraseña no es" : "Este link pide contraseña");
      }
    }
    const [result] = await pool.query(`UPDATE shares SET views = views + 1, opened_at = ? WHERE ${alive}`, [Date.now(), parts[2], Date.now()]);
    if (!result.affectedRows) throw gone;
    const [[share]] = await pool.query("SELECT name, kind, data, expires_at, max_views, views, view_seconds, file_size FROM shares WHERE id = ?", [parts[2]]);
    const ticket = share.file_size === null ? null : randomBytes(18).toString("base64url");
    if (ticket) shareTickets.set(ticket, { id: parts[2], until: Date.now() + SHARE_TICKET_MS });
    return sendJson(response, 200, {
      name: share.name,
      kind: share.kind,
      data: JSON.parse(share.data),
      expiresAt: Number(share.expires_at),
      viewsLeft: share.max_views === null ? null : share.max_views - share.views,
      viewSeconds: share.view_seconds,
      fileSize: share.file_size === null ? null : Number(share.file_size),
      fileTicket: ticket,
    });
  }
  // The encrypted file of an opened link, with the ticket that opening gave.
  if (parts[1] === "shares" && parts[2] && parts[3] === "file" && method === "GET") {
    const ticket = shareTickets.get(url.searchParams.get("t") ?? "");
    if (!ticket || ticket.id !== parts[2] || ticket.until < Date.now()) throw new HttpError(404, "El link venció: ábrelo de nuevo");
    const file = await shareFiles.open(parts[2]);
    if (!file) throw new HttpError(404, "El archivo ya no está");
    response.writeHead(200, { "Content-Type": "application/octet-stream", "Content-Length": file.size, "Cache-Control": "no-store" });
    return void file.stream.pipe(response);
  }

  // Logging in from a PC: a session (device + token) for that PC.
  if (parts[1] === "auth" && parts[2] === "login" && method === "POST") {
    const address = clientAddress(request);
    if (isLockedOut(address)) throw new HttpError(429, "Demasiados intentos. Espera unos minutos.");
    const { email, password, device: deviceName } = await readJson(request);
    const [[user]] = await pool.query("SELECT id, email, password_hash FROM users WHERE email = ?", [normalizeEmail(email)]);
    if (!user || !(await verifyPassword(password ?? "", user.password_hash))) {
      noteFailure(address);
      throw new HttpError(401, "Correo o contraseña incorrectos");
    }
    loginFailures.delete(address);
    const device = await createDevice(user.id, String(deviceName ?? "").trim() || "PC");
    return sendJson(response, 200, { token: device.token, device: { id: device.id, name: device.name }, user: { email: user.email } });
  }

  // Login web (public/login, como el de Orca): la página manda correo y contraseña, se crea la sesión de esa PC y el
  // navegador vuelve a la app local con un código de un solo uso; la app lo canjea por el token. El token nunca pasa por
  // la URL, y solo se vuelve a una dirección de esta misma PC (127.0.0.1 o localhost), como las apps nativas en OAuth.
  if (parts[1] === "auth" && parts[2] === "web-login" && method === "POST") {
    const address = clientAddress(request);
    if (isLockedOut(address)) throw new HttpError(429, "Demasiados intentos. Espera unos minutos.");
    const { email, password, device: deviceName, redirect, state } = await readJson(request);
    const back = loopbackRedirect(redirect);
    if (!back) throw new HttpError(400, "La app tiene que abrir esta página desde la misma PC");
    const [[user]] = await pool.query("SELECT id, email, password_hash FROM users WHERE email = ?", [normalizeEmail(email)]);
    if (!user || !(await verifyPassword(password ?? "", user.password_hash))) {
      noteFailure(address);
      throw new HttpError(401, "Correo o contraseña incorrectos");
    }
    loginFailures.delete(address);
    const device = await createDevice(user.id, String(deviceName ?? "").trim() || "PC");
    const code = randomBytes(24).toString("base64url");
    webLoginCodes.set(code, { expiresAt: Date.now() + WEB_LOGIN_CODE_MS, session: { token: device.token, device: { id: device.id, name: device.name }, user: { email: user.email } } });
    back.searchParams.set("code", code);
    if (state) back.searchParams.set("state", String(state));
    return sendJson(response, 200, { redirect: back.toString() });
  }
  if (parts[1] === "auth" && parts[2] === "exchange" && method === "POST") {
    const { code } = await readJson(request);
    const entry = webLoginCodes.get(String(code ?? ""));
    webLoginCodes.delete(String(code ?? ""));
    if (!entry || entry.expiresAt < Date.now()) throw new HttpError(400, "El código venció. Inicia sesión de nuevo.");
    return sendJson(response, 200, entry.session);
  }

  // El teléfono canjea el código del QR de una PC por su propia sesión (sin token: el código es la prueba).
  if (parts[1] === "auth" && parts[2] === "phone-claim" && method === "POST") {
    const { code, device: deviceName } = await readJson(request);
    const entry = phoneCodes.get(String(code ?? ""));
    phoneCodes.delete(String(code ?? ""));
    if (!entry || entry.expiresAt < Date.now()) throw new HttpError(400, "Ese código venció o ya se usó. Muestra uno nuevo en la PC.");
    const device = await createDevice(entry.userId, String(deviceName ?? "").trim() || "iPhone");
    return sendJson(response, 200, { token: device.token, device: { id: device.id, name: device.name }, user: { email: entry.email } });
  }

  // The phone app follows the account's PCs live through here (relay.mjs).
  notifications ??= createPush({ db: createMysqlPushStore(pool), readJson, sendJson, HttpError });
  relay ??= createRelay({ authenticate, readJson, sendJson, HttpError, push: notifications });
  if (await relay.handle(request, response, parts, url)) return;

  const device = await authenticate(request);
  if (parts[1] === "links") return links.account(request, response, device, parts);
  if (parts[1] === "artefactos") return artefactos.account(request, response, device, parts);

  // The iOS app's notifications: registering its tokens (push.mjs).
  if (await notifications.handle(request, response, parts, device)) return;

  // Una PC con sesión pide un código para que un teléfono entre a la misma cuenta.
  if (parts[1] === "auth" && parts[2] === "phone-code" && method === "POST") {
    const code = randomBytes(24).toString("base64url");
    const expiresAt = Date.now() + PHONE_CODE_MS;
    phoneCodes.set(code, { userId: device.user_id, email: device.email, expiresAt });
    return sendJson(response, 200, { code, expiresAt });
  }

  if (parts[1] === "me" && method === "GET") return sendJson(response, 200, { device: { id: device.id, name: device.name }, user: { email: device.email }, cursor: lastSeq });

  if (parts[1] === "auth" && parts[2] === "password" && method === "POST") {
    const { current, next } = await readJson(request);
    const [[user]] = await pool.query("SELECT password_hash FROM users WHERE id = ?", [device.user_id]);
    if (!(await verifyPassword(current ?? "", user.password_hash))) throw new HttpError(400, "La contraseña actual no es esa");
    if (String(next ?? "").length < MIN_PASSWORD_LENGTH) throw new HttpError(400, `La nueva contraseña tiene que tener al menos ${MIN_PASSWORD_LENGTH} caracteres`);
    await pool.query("UPDATE users SET password_hash = ? WHERE id = ?", [await hashPassword(String(next)), device.user_id]);
    return sendJson(response, 200, { ok: true });
  }

  if (parts[1] === "push" && method === "POST") {
    const { changes } = await readJson(request);
    if (!Array.isArray(changes)) throw new HttpError(400, "Falta changes");
    return sendJson(response, 200, await push(device, changes));
  }

  if (parts[1] === "pull" && method === "GET") {
    const since = Number(url.searchParams.get("since")) || 0;
    const limit = Math.min(PULL_PAGE, Math.max(1, Number(url.searchParams.get("limit")) || PULL_PAGE));
    // ?store= reads a single store (the Mis envs page only needs "envs", not the whole account).
    const store = url.searchParams.get("store");
    const [rows] = store
      ? await pool.query("SELECT store, id, data, deleted, updated_at, device, seq FROM records WHERE user_id = ? AND store = ? AND seq > ? ORDER BY seq LIMIT ?", [device.user_id, store, since, limit])
      : await pool.query("SELECT store, id, data, deleted, updated_at, device, seq FROM records WHERE user_id = ? AND seq > ? ORDER BY seq LIMIT ?", [device.user_id, since, limit]);
    const changes = rows.map((row) => ({ store: row.store, id: row.id, updatedAt: Number(row.updated_at), device: row.device, deleted: Boolean(row.deleted), data: row.data === null ? null : JSON.parse(row.data), seq: Number(row.seq) }));
    return sendJson(response, 200, { changes, cursor: changes.at(-1)?.seq ?? since, more: rows.length === limit });
  }

  // What the server holds for this account, per group: live records only, without the shape markers ("__shape",
  // "key#"); the notes (prefs "lens-ws-notes#<id>") are counted apart from the other preferences.
  if (parts[1] === "stats" && method === "GET") {
    const [rows] = await pool.query(
      `SELECT CASE WHEN store = 'prefs' AND id LIKE 'lens-ws-notes#_%' THEN 'notes' ELSE store END AS grp, COUNT(*) AS live
       FROM records WHERE user_id = ? AND deleted = 0 AND id <> '__shape' AND id NOT LIKE '%#' GROUP BY grp ORDER BY grp`,
      [device.user_id],
    );
    return sendJson(response, 200, { cursor: lastSeq, groups: Object.fromEntries(rows.map((row) => [row.grp, Number(row.live)])) });
  }

  // Which of these files the server doesn't have yet (so a client only uploads those).
  if (parts[1] === "blobs" && parts[2] === "missing" && method === "POST") {
    const { hashes } = await readJson(request);
    const valid = (Array.isArray(hashes) ? hashes : []).filter((hash) => /^[0-9a-f]{64}$/.test(hash));
    const missing = [];
    for (const hash of valid) if (!(await hasBlob(hash))) missing.push(hash);
    return sendJson(response, 200, { missing });
  }
  if (parts[1] === "blobs" && /^[0-9a-f]{64}$/.test(parts[2] ?? "")) {
    const hash = parts[2];
    if (method === "PUT") {
      if (await hasBlob(hash)) {
        request.resume();
        return sendJson(response, 200, { ok: true, existed: true });
      }
      const size = await receiveBlob(request, hash);
      await blobStore.commit(hash);
      await pool.query("INSERT IGNORE INTO blobs (sha256, size, created_at, device) VALUES (?, ?, ?, ?)", [hash, size, Date.now(), device.id]);
      return sendJson(response, 200, { ok: true, size });
    }
    if (method === "GET" || method === "HEAD") {
      const blob = await blobStore.open(hash, { withBody: method === "GET" });
      if (!blob) throw new HttpError(404, "No existe");
      response.writeHead(200, { "Content-Type": "application/octet-stream", "Content-Length": blob.size, "Cache-Control": "private, max-age=31536000, immutable" });
      if (method === "HEAD") return response.end();
      return void blob.stream.pipe(response);
    }
  }
  // A link that opens one file straight from R2 for an hour, for sharing it; only for files this account uploaded.
  if (parts[1] === "blobs" && /^[0-9a-f]{64}$/.test(parts[2] ?? "") && parts[3] === "link" && method === "POST") {
    const [owned] = await pool.query("SELECT 1 FROM blobs b JOIN devices d ON d.id = b.device WHERE b.sha256 = ? AND d.user_id = ?", [parts[2], device.user_id]);
    if (!owned.length) throw new HttpError(404, "No existe");
    const { name } = await readJson(request);
    const url = await blobStore.signedUrl(parts[2], typeof name === "string" ? name.slice(0, 200) : "");
    if (!url) throw new HttpError(501, "Los links necesitan R2");
    return sendJson(response, 200, { url, expiresIn: 3600 });
  }

  // This account's PCs: the list, and closing one's session (closing your own is logging out).
  // The account's share links: create (already encrypted by the browser), list, revoke.
  if (parts[1] === "shares") {
    if (!parts[2] && method === "POST") {
      const { name, data, expiresIn, maxViews, kind, password, viewSeconds } = await readJson(request);
      const text = JSON.stringify(data ?? null);
      if (!data?.iv || !data?.ciphertext) throw new HttpError(400, "Falta el contenido cifrado");
      if (text.length > MAX_SHARE_BYTES) throw new HttpError(413, "Es demasiado grande para compartir");
      const lifetime = Math.min(MAX_SHARE_MS, Math.max(60_000, Number(expiresIn) || 0));
      const views = maxViews === null || maxViews === undefined ? null : Math.max(1, Math.min(1000, Math.floor(Number(maxViews)) || 1));
      const seconds = viewSeconds ? Math.max(5, Math.min(86_400, Math.floor(Number(viewSeconds)) || 0)) : null;
      const passwordHash = password ? await hashPassword(String(password).slice(0, 200)) : null;
      const id = randomBytes(16).toString("base64url");
      const createdAt = Date.now();
      await pool.query("INSERT INTO shares (id, user_id, name, kind, data, created_at, expires_at, max_views, password_hash, view_seconds) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)", [
        id,
        device.user_id,
        String(name ?? "env").slice(0, 300),
        SHARE_KINDS.has(kind) ? kind : "env",
        text,
        createdAt,
        createdAt + lifetime,
        views,
        passwordHash,
        seconds,
      ]);
      return sendJson(response, 201, { id, expiresAt: createdAt + lifetime, maxViews: views });
    }
    // The link's file, encrypted by the browser: streamed to disk with a size cap, then to R2. Only its owner, once.
    if (parts[2] && parts[3] === "file" && method === "PUT") {
      const [[share]] = await pool.query("SELECT file_size FROM shares WHERE id = ? AND user_id = ? AND revoked = 0", [parts[2], device.user_id]);
      if (!share) throw new HttpError(404, "No existe");
      if (share.file_size !== null) throw new HttpError(409, "Este link ya tiene su archivo");
      if (Number(request.headers["content-length"] ?? 0) > MAX_SHARE_FILE_BYTES) throw new HttpError(413, "El archivo pesa más de 200 MB");
      const partial = shareFiles.partialPath(parts[2]);
      const size = await new Promise((resolveFile, rejectFile) => {
        let total = 0;
        const output = createWriteStream(partial);
        const fail = (error) => {
          output.destroy();
          rmSync(partial, { force: true });
          rejectFile(error);
        };
        request.on("data", (chunk) => {
          total += chunk.length;
          if (total > MAX_SHARE_FILE_BYTES) {
            request.destroy();
            fail(new HttpError(413, "El archivo pesa más de 200 MB"));
          }
        });
        request.on("aborted", () => fail(new HttpError(400, "Se cortó la subida")));
        output.on("error", fail);
        output.on("finish", () => resolveFile(total));
        request.pipe(output);
      });
      await shareFiles.save(parts[2], partial);
      await pool.query("UPDATE shares SET file_size = ? WHERE id = ?", [size, parts[2]]);
      return sendJson(response, 200, { ok: true, size });
    }
    if (!parts[2] && method === "GET") {
      // Expired or revoked ones older than a week are swept here, so the table doesn't grow forever.
      const [old] = await pool.query("SELECT id, file_size FROM shares WHERE user_id = ? AND (revoked = 1 OR expires_at < ?) AND created_at < ?", [device.user_id, Date.now(), Date.now() - 7 * 86_400_000]);
      for (const row of old) if (row.file_size !== null) await shareFiles.remove(row.id);
      if (old.length) await pool.query("DELETE FROM shares WHERE id IN (?)", [old.map((row) => row.id)]);
      const [rows] = await pool.query("SELECT id, name, kind, created_at, expires_at, max_views, views, revoked, password_hash, view_seconds, file_size FROM shares WHERE user_id = ? ORDER BY created_at DESC", [device.user_id]);
      const now = Date.now();
      return sendJson(response, 200, {
        shares: rows.map((row) => ({
          id: row.id,
          name: row.name,
          kind: row.kind,
          hasPassword: Boolean(row.password_hash),
          viewSeconds: row.view_seconds,
          fileSize: row.file_size === null ? null : Number(row.file_size),
          createdAt: Number(row.created_at),
          expiresAt: Number(row.expires_at),
          maxViews: row.max_views,
          views: row.views,
          isActive: !row.revoked && Number(row.expires_at) > now && (row.max_views === null || row.views < row.max_views),
        })),
      });
    }
    if (parts[2] && method === "DELETE") {
      const [result] = await pool.query("UPDATE shares SET revoked = 1 WHERE id = ? AND user_id = ?", [parts[2], device.user_id]);
      if (result.affectedRows) await shareFiles.remove(parts[2]);
      return sendJson(response, 200, { ok: true });
    }
    throw new HttpError(404, "No existe");
  }

  if (parts[1] === "devices") {
    if (method === "GET" && parts.length === 2) {
      const [rows] = await pool.query("SELECT id, name, created_at, last_seen FROM devices WHERE user_id = ? AND revoked = 0 ORDER BY created_at", [device.user_id]);
      return sendJson(response, 200, { devices: rows.map((row) => ({ id: row.id, name: row.name, createdAt: Number(row.created_at), lastSeen: row.last_seen === null ? null : Number(row.last_seen), isYou: row.id === device.id })) });
    }
    if (method === "DELETE" && parts[2]) {
      await pool.query("UPDATE devices SET revoked = 1 WHERE id = ? AND user_id = ?", [parts[2], device.user_id]);
      // A closed session stops getting notifications.
      await notifications.forgetDevice(parts[2], device.user_id);
      return sendJson(response, 200, { ok: true });
    }
  }

  throw new HttpError(404, "No existe");
};

// ── Command line ─────────────────────────────────────────────────────────────────────────────────

await connect();
lastSeq = Number((await pool.query("SELECT COALESCE(MAX(seq), 0) AS seq FROM records"))[0][0].seq);
const [command, argument] = process.argv.slice(2);
if (command === "add-user") {
  const email = normalizeEmail(argument);
  if (!/^[^@\s]+@[^@\s]+$/.test(email)) throw new Error("Uso: node server.mjs add-user correo@dominio");
  const password = temporaryPassword();
  const id = randomUUID().slice(0, 8);
  await pool.query("INSERT INTO users (id, email, password_hash, created_at) VALUES (?, ?, ?, ?)", [id, email, await hashPassword(password), Date.now()]);
  // Data from before accounts existed (no owner) becomes this account's.
  const [adoptedDevices] = await pool.query("UPDATE devices SET user_id = ? WHERE user_id = ''", [id]);
  const [adoptedRecords] = await pool.query("UPDATE records SET user_id = ? WHERE user_id = ''", [id]);
  console.log(`Cuenta ${email} creada (${adoptedRecords.affectedRows} registros y ${adoptedDevices.affectedRows} PCs pasaron a ella).\nContraseña temporal (cámbiala en Workspaces): ${password}`);
  await pool.end();
} else if (command === "reset-password") {
  const password = temporaryPassword();
  const [result] = await pool.query("UPDATE users SET password_hash = ? WHERE email = ?", [await hashPassword(password), normalizeEmail(argument)]);
  console.log(result.affectedRows ? `Contraseña temporal: ${password}` : "No hay una cuenta con ese correo");
  await pool.end();
} else if (command === "users") {
  console.table((await pool.query("SELECT id, email, created_at FROM users"))[0]);
  await pool.end();
} else if (command === "devices") {
  console.table((await pool.query("SELECT id, user_id, name, created_at, last_seen, revoked FROM devices ORDER BY created_at"))[0]);
  await pool.end();
} else {
  createServer((request, response) => {
    route(request, response).catch((error) => {
      const status = error instanceof HttpError ? error.status : 500;
      if (status === 500) console.error(error);
      if (!response.headersSent) sendJson(response, status, { error: status === 500 ? "Error del servidor" : error.message });
      else response.end();
    });
  }).listen(PORT, HOST, () => console.log(`Lens Sync en http://${HOST}:${PORT}`));
}
