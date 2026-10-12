#!/usr/bin/env node
// Captura Cloud: accounts and share links for Captura. The desktop app uploads a capture (image or video) and gets a
// link, captura.josbert.dev/s/<slug>, a public page that shows it and counts its views. A share can be updated with a
// new version of the file (same link) or stopped (the file is deleted). Files live on disk, one folder per share.
//
// Accounts: email + password (scrypt). Signing up from the app only works with CAPTURA_ALLOW_SIGNUP=true; otherwise
// accounts are made here, from the command line. Each login is a session with its own token; only its hash is stored.
//
//   node server.mjs                            serve (CAPTURA_PORT, default 8090)
//   node server.mjs add-user correo@x.com      create an account (prints a temporary password)
//   node server.mjs reset-password correo@x.com
//   node server.mjs users
import { createHash, randomBytes, randomUUID, scrypt, timingSafeEqual } from "node:crypto";
import { createReadStream, createWriteStream, mkdirSync, renameSync, rmSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { join } from "node:path";
import { promisify } from "node:util";
import mysql from "mysql2/promise";
import { renderNotFound, renderSharePage } from "./share-page.mjs";

const PORT = Number(process.env.CAPTURA_PORT ?? 8090);
const HOST = process.env.CAPTURA_HOST ?? "0.0.0.0";
const DATABASE_URL = process.env.CAPTURA_DATABASE_URL ?? "mysql://captura:captura@127.0.0.1:3352/captura";
const FILES_DIRECTORY = process.env.CAPTURA_FILES ?? join(process.cwd(), "files");
const PUBLIC_URL = (process.env.CAPTURA_PUBLIC_URL ?? "https://captura.josbert.dev").replace(/\/$/, "");
const ALLOWS_SIGNUP = process.env.CAPTURA_ALLOW_SIGNUP === "true";
const MAX_JSON_BYTES = 64 * 1024;
const MAX_FILE_BYTES = 2 * 1024 * 1024 * 1024;
const CONNECT_RETRIES = 30;
const CONNECT_RETRY_MS = 2000;
const LOGIN_FAILURES_ALLOWED = 8;
const LOGIN_WINDOW_MS = 15 * 60_000;
const VIEW_DEDUPE_MS = 6 * 60 * 60_000;
const MIN_PASSWORD_LENGTH = 10;
const SLUG_LENGTH = 10;
const SLUG_ALPHABET = "abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const ALLOWED_TYPES = new Map([
  ["image/png", "png"],
  ["image/jpeg", "jpg"],
  ["image/gif", "gif"],
  ["video/mp4", "mp4"],
]);
const scryptAsync = promisify(scrypt);

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS users (id VARCHAR(16) PRIMARY KEY, email VARCHAR(191) NOT NULL UNIQUE, name VARCHAR(120) NOT NULL DEFAULT '', password_hash VARCHAR(200) NOT NULL, created_at BIGINT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS sessions (id VARCHAR(16) PRIMARY KEY, user_id VARCHAR(16) NOT NULL, name VARCHAR(120) NOT NULL, token_hash CHAR(64) NOT NULL UNIQUE, created_at BIGINT NOT NULL, last_seen BIGINT NULL, revoked TINYINT(1) NOT NULL DEFAULT 0, INDEX sessions_user (user_id))`,
  `CREATE TABLE IF NOT EXISTS shares (slug VARCHAR(16) PRIMARY KEY, user_id VARCHAR(16) NOT NULL, title VARCHAR(300) NOT NULL, kind VARCHAR(16) NOT NULL, content_type VARCHAR(40) NOT NULL, file_name VARCHAR(80) NOT NULL, size BIGINT NOT NULL, width INT NOT NULL DEFAULT 0, height INT NOT NULL DEFAULT 0, duration_ms BIGINT NOT NULL DEFAULT 0, views BIGINT NOT NULL DEFAULT 0, version INT NOT NULL DEFAULT 1, created_at BIGINT NOT NULL, updated_at BIGINT NOT NULL, INDEX shares_user (user_id))`,
];

mkdirSync(FILES_DIRECTORY, { recursive: true });
const pool = mysql.createPool({ uri: DATABASE_URL, connectionLimit: 8, charset: "utf8mb4", supportBigNumbers: true, bigNumberStrings: false });

// MySQL may still be starting when the container comes up.
const connect = async () => {
  for (let attempt = 1; ; attempt += 1) {
    try {
      for (const statement of SCHEMA) await pool.query(statement);
      return;
    } catch (error) {
      if (attempt >= CONNECT_RETRIES) throw error;
      console.log(`MySQL todavía no responde (${error.code ?? error.message}); reintento ${attempt}/${CONNECT_RETRIES}`);
      await new Promise((resolveWait) => setTimeout(resolveWait, CONNECT_RETRY_MS));
    }
  }
};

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
        request.destroy();
        rejectBody(new HttpError(413, "Pedido demasiado grande"));
      } else chunks.push(chunk);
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

// ── Accounts & sessions ──────────────────────────────────────────────────────────────────────────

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
const isValidEmail = (email) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email);
const hashToken = (token) => createHash("sha256").update(token).digest("hex");
const shortId = () => randomUUID().slice(0, 8);

const createSession = async (userId, name) => {
  const token = `cap_${randomBytes(24).toString("base64url")}`;
  await pool.query("INSERT INTO sessions (id, user_id, name, token_hash, created_at) VALUES (?, ?, ?, ?, ?)", [shortId(), userId, String(name).slice(0, 120), hashToken(token), Date.now()]);
  return token;
};

const loginFailures = new Map();
const isLockedOut = (address) => {
  const failures = (loginFailures.get(address) ?? []).filter((at) => Date.now() - at < LOGIN_WINDOW_MS);
  loginFailures.set(address, failures);
  return failures.length >= LOGIN_FAILURES_ALLOWED;
};
const noteFailure = (address) => loginFailures.set(address, [...(loginFailures.get(address) ?? []), Date.now()]);
// The API is only reachable through nginx on the same host, so the client's address is nginx's X-Forwarded-For.
const clientAddress = (request) => String(request.headers["x-forwarded-for"] ?? request.socket.remoteAddress ?? "").split(",")[0].trim();

const authenticate = async (request) => {
  const token = /^Bearer\s+(\S+)$/i.exec(request.headers.authorization ?? "")?.[1];
  const [[session]] = token
    ? await pool.query(
        "SELECT sessions.id, sessions.user_id, sessions.revoked, users.email, users.name FROM sessions JOIN users ON users.id = sessions.user_id WHERE sessions.token_hash = ?",
        [hashToken(token)],
      )
    : [[]];
  if (!session || session.revoked) throw new HttpError(401, "Tu sesión se cerró: vuelve a iniciar sesión");
  void pool.query("UPDATE sessions SET last_seen = ? WHERE id = ?", [Date.now(), session.id]);
  return session;
};

// ── Shares ───────────────────────────────────────────────────────────────────────────────────────

const newSlug = () => Array.from(randomBytes(SLUG_LENGTH), (byte) => SLUG_ALPHABET[byte % SLUG_ALPHABET.length]).join("");
const shareFolder = (slug) => join(FILES_DIRECTORY, slug);
const sharePath = (share) => join(shareFolder(share.slug), share.file_name);
const shareUrl = (slug) => `${PUBLIC_URL}/s/${slug}`;
const shareJson = (share) => ({
  slug: share.slug,
  url: shareUrl(share.slug),
  title: share.title,
  kind: share.kind,
  views: Number(share.views),
  version: Number(share.version),
  createdAt: Number(share.created_at),
  updatedAt: Number(share.updated_at),
});

const headerText = (request, name) => {
  try {
    return decodeURIComponent(String(request.headers[name] ?? ""));
  } catch {
    return "";
  }
};

// Streams the upload into the share's folder under a new name; the previous version is removed once it's in place.
const receiveFile = (request, folder, fileName) =>
  new Promise((resolveFile, rejectFile) => {
    mkdirSync(folder, { recursive: true });
    const target = join(folder, fileName);
    const partial = `${target}.part`;
    const output = createWriteStream(partial);
    let size = 0;
    let hasFailed = false;
    const fail = (error) => {
      if (hasFailed) return;
      hasFailed = true;
      output.destroy();
      rmSync(partial, { force: true });
      rejectFile(error);
    };
    request.on("data", (chunk) => {
      size += chunk.length;
      if (size > MAX_FILE_BYTES) {
        request.destroy();
        fail(new HttpError(413, "El archivo pasa de 2 GB"));
      }
    });
    request.on("aborted", () => fail(new HttpError(400, "Se cortó la subida")));
    output.on("error", fail);
    output.on("finish", () => {
      if (hasFailed) return;
      if (!size) return fail(new HttpError(400, "El archivo llegó vacío"));
      renameSync(partial, target);
      resolveFile(size);
    });
    request.pipe(output);
  });

const uploadMetadata = (request) => {
  const contentType = String(request.headers["content-type"] ?? "").split(";")[0].trim();
  const extension = ALLOWED_TYPES.get(contentType);
  if (!extension) throw new HttpError(415, "Solo se comparten imágenes PNG, JPEG o GIF y videos MP4");
  return {
    contentType,
    extension,
    title: headerText(request, "x-title").slice(0, 300) || "Captura",
    kind: contentType.startsWith("video/") ? "recording" : "screenshot",
    width: Number(request.headers["x-width"]) || 0,
    height: Number(request.headers["x-height"]) || 0,
    durationMs: Number(request.headers["x-duration-ms"]) || 0,
  };
};

const ownShare = async (slug, userId) => {
  const [[share]] = await pool.query("SELECT * FROM shares WHERE slug = ? AND user_id = ?", [slug, userId]);
  if (!share) throw new HttpError(404, "Ese enlace no existe");
  return share;
};

// Views are counted once per visitor (address + browser) per share every few hours.
const recentViews = new Map();
const countView = (request, slug) => {
  const visitor = createHash("sha256").update(`${clientAddress(request)}|${request.headers["user-agent"] ?? ""}|${slug}`).digest("hex");
  const now = Date.now();
  for (const [key, seenAt] of recentViews) if (now - seenAt > VIEW_DEDUPE_MS) recentViews.delete(key);
  if (recentViews.has(visitor)) return false;
  recentViews.set(visitor, now);
  void pool.query("UPDATE shares SET views = views + 1 WHERE slug = ?", [slug]);
  return true;
};

// Files answer byte ranges, which is how browsers play and seek a video.
const sendFile = (request, response, share, isDownload) => {
  const path = sharePath(share);
  const total = statSync(path).size;
  const headers = {
    "Content-Type": share.content_type,
    "Accept-Ranges": "bytes",
    "Cache-Control": "public, max-age=300",
    ...(isDownload && { "Content-Disposition": `attachment; filename="${encodeURIComponent(share.title)}.${share.file_name.split(".").pop()}"` }),
  };
  const range = /^bytes=(\d*)-(\d*)$/.exec(String(request.headers.range ?? ""));
  if (range && total > 0) {
    const start = range[1] ? Number(range[1]) : Math.max(total - Number(range[2]), 0);
    const end = range[1] && range[2] ? Math.min(Number(range[2]), total - 1) : total - 1;
    if (start > end || start >= total) {
      response.writeHead(416, { "Content-Range": `bytes */${total}` });
      return response.end();
    }
    response.writeHead(206, { ...headers, "Content-Range": `bytes ${start}-${end}/${total}`, "Content-Length": end - start + 1 });
    if (request.method === "HEAD") return response.end();
    return void createReadStream(path, { start, end }).pipe(response);
  }
  response.writeHead(200, { ...headers, "Content-Length": total });
  if (request.method === "HEAD") return response.end();
  createReadStream(path).pipe(response);
};

const sendHtml = (response, status, html) => {
  response.writeHead(status, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" });
  response.end(html);
};

const servePublic = async (request, response, parts) => {
  const [[share]] = await pool.query("SELECT * FROM shares WHERE slug = ?", [parts[1] ?? ""]);
  if (!share) return sendHtml(response, 404, renderNotFound());
  if (parts[2] === "file") return sendFile(request, response, share, false);
  if (parts[2] === "download") return sendFile(request, response, share, true);
  const isNewView = countView(request, share.slug);
  return sendHtml(response, 200, renderSharePage({ ...shareJson(share), views: Number(share.views) + (isNewView ? 1 : 0), width: share.width, height: share.height, durationMs: Number(share.duration_ms), fileUrl: `${shareUrl(share.slug)}/file`, downloadUrl: `${shareUrl(share.slug)}/download` }));
};

const route = async (request, response) => {
  const url = new URL(request.url ?? "/", "http://localhost");
  const method = request.method ?? "GET";
  const parts = url.pathname.split("/").filter(Boolean);
  if (parts[0] === "s" && (method === "GET" || method === "HEAD")) return servePublic(request, response, parts);
  if (parts[0] !== "v1") return sendHtml(response, 404, renderNotFound());

  if (parts[1] === "health" && method === "GET") return sendJson(response, 200, { ok: true });
  if (parts[1] === "config" && method === "GET") return sendJson(response, 200, { allowsSignup: ALLOWS_SIGNUP });

  if (parts[1] === "auth" && method === "POST" && (parts[2] === "login" || parts[2] === "signup")) {
    const address = clientAddress(request);
    if (isLockedOut(address)) throw new HttpError(429, "Demasiados intentos. Espera unos minutos.");
    const { email, password, name, device } = await readJson(request);
    const normalizedEmail = normalizeEmail(email);
    if (parts[2] === "signup") {
      if (!ALLOWS_SIGNUP) throw new HttpError(403, "En este servidor las cuentas las crea el administrador");
      if (!isValidEmail(normalizedEmail)) throw new HttpError(400, "Ese correo no es válido");
      if (String(password ?? "").length < MIN_PASSWORD_LENGTH) throw new HttpError(400, `La contraseña necesita al menos ${MIN_PASSWORD_LENGTH} caracteres`);
      const [[existing]] = await pool.query("SELECT 1 FROM users WHERE email = ?", [normalizedEmail]);
      if (existing) throw new HttpError(409, "Ya hay una cuenta con ese correo");
      await pool.query("INSERT INTO users (id, email, name, password_hash, created_at) VALUES (?, ?, ?, ?, ?)", [shortId(), normalizedEmail, String(name ?? "").trim().slice(0, 120), await hashPassword(String(password)), Date.now()]);
    }
    const [[user]] = await pool.query("SELECT id, email, name, password_hash FROM users WHERE email = ?", [normalizedEmail]);
    if (!user || !(await verifyPassword(password ?? "", user.password_hash))) {
      noteFailure(address);
      throw new HttpError(401, "Correo o contraseña incorrectos");
    }
    loginFailures.delete(address);
    const token = await createSession(user.id, String(device ?? "").trim() || "PC");
    return sendJson(response, 200, { token, user: { email: user.email, name: user.name } });
  }

  const session = await authenticate(request);

  if (parts[1] === "me" && method === "GET") return sendJson(response, 200, { user: { email: session.email, name: session.name } });
  if (parts[1] === "auth" && parts[2] === "logout" && method === "POST") {
    await pool.query("UPDATE sessions SET revoked = 1 WHERE id = ?", [session.id]);
    return sendJson(response, 200, { ok: true });
  }
  if (parts[1] === "account" && parts[2] === "password" && method === "POST") {
    const { currentPassword, newPassword } = await readJson(request);
    const [[user]] = await pool.query("SELECT password_hash FROM users WHERE id = ?", [session.user_id]);
    if (!(await verifyPassword(currentPassword ?? "", user.password_hash))) throw new HttpError(401, "La contraseña actual no es correcta");
    if (String(newPassword ?? "").length < MIN_PASSWORD_LENGTH) throw new HttpError(400, `La contraseña necesita al menos ${MIN_PASSWORD_LENGTH} caracteres`);
    await pool.query("UPDATE users SET password_hash = ? WHERE id = ?", [await hashPassword(String(newPassword)), session.user_id]);
    return sendJson(response, 200, { ok: true });
  }

  if (parts[1] === "shares") {
    const slug = parts[2];
    if (!slug && method === "GET") {
      const [shares] = await pool.query("SELECT * FROM shares WHERE user_id = ? ORDER BY created_at DESC", [session.user_id]);
      return sendJson(response, 200, { shares: shares.map(shareJson) });
    }
    if (!slug && method === "POST") {
      const metadata = uploadMetadata(request);
      const newShareSlug = newSlug();
      const fileName = `1.${metadata.extension}`;
      const size = await receiveFile(request, shareFolder(newShareSlug), fileName);
      const now = Date.now();
      await pool.query(
        "INSERT INTO shares (slug, user_id, title, kind, content_type, file_name, size, width, height, duration_ms, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
        [newShareSlug, session.user_id, metadata.title, metadata.kind, metadata.contentType, fileName, size, metadata.width, metadata.height, metadata.durationMs, now, now],
      );
      return sendJson(response, 201, shareJson((await pool.query("SELECT * FROM shares WHERE slug = ?", [newShareSlug]))[0][0]));
    }
    if (slug && method === "PUT") {
      const share = await ownShare(slug, session.user_id);
      const metadata = uploadMetadata(request);
      const version = Number(share.version) + 1;
      const fileName = `${version}.${metadata.extension}`;
      const size = await receiveFile(request, shareFolder(slug), fileName);
      rmSync(sharePath(share), { force: true });
      await pool.query(
        "UPDATE shares SET title = ?, kind = ?, content_type = ?, file_name = ?, size = ?, width = ?, height = ?, duration_ms = ?, version = ?, updated_at = ? WHERE slug = ?",
        [metadata.title, metadata.kind, metadata.contentType, fileName, size, metadata.width, metadata.height, metadata.durationMs, version, Date.now(), slug],
      );
      return sendJson(response, 200, shareJson((await pool.query("SELECT * FROM shares WHERE slug = ?", [slug]))[0][0]));
    }
    if (slug && method === "PATCH") {
      await ownShare(slug, session.user_id);
      const { title } = await readJson(request);
      await pool.query("UPDATE shares SET title = ?, updated_at = ? WHERE slug = ?", [String(title ?? "").slice(0, 300) || "Captura", Date.now(), slug]);
      return sendJson(response, 200, shareJson((await pool.query("SELECT * FROM shares WHERE slug = ?", [slug]))[0][0]));
    }
    if (slug && method === "DELETE") {
      await ownShare(slug, session.user_id);
      await pool.query("DELETE FROM shares WHERE slug = ?", [slug]);
      rmSync(shareFolder(slug), { recursive: true, force: true });
      return sendJson(response, 200, { ok: true });
    }
  }

  throw new HttpError(404, "No existe");
};

// ── Command line ─────────────────────────────────────────────────────────────────────────────────

await connect();
const [command, argument] = process.argv.slice(2);
if (command === "add-user") {
  const email = normalizeEmail(argument);
  if (!isValidEmail(email)) throw new Error("Uso: node server.mjs add-user correo@dominio");
  const password = temporaryPassword();
  await pool.query("INSERT INTO users (id, email, password_hash, created_at) VALUES (?, ?, ?, ?)", [shortId(), email, await hashPassword(password), Date.now()]);
  console.log(`Cuenta ${email} creada.\nContraseña temporal (cámbiala en Captura → Base → Ajustes → Cuenta): ${password}`);
  await pool.end();
} else if (command === "reset-password") {
  const password = temporaryPassword();
  const [result] = await pool.query("UPDATE users SET password_hash = ? WHERE email = ?", [await hashPassword(password), normalizeEmail(argument)]);
  console.log(result.affectedRows ? `Contraseña temporal: ${password}` : "No hay una cuenta con ese correo");
  await pool.end();
} else if (command === "users") {
  console.table((await pool.query("SELECT id, email, name, created_at FROM users"))[0]);
  await pool.end();
} else {
  createServer((request, response) => {
    route(request, response).catch((error) => {
      const status = error instanceof HttpError ? error.status : 500;
      if (status === 500) console.error(error);
      if (!response.headersSent) sendJson(response, status, { error: status === 500 ? "Error del servidor" : error.message });
      else response.end();
    });
  }).listen(PORT, HOST, () => console.log(`Captura Cloud en http://${HOST}:${PORT}`));
}
