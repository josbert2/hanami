// Credenciales: the logins of each workspace, local (test users, seeds, dev admin) and production, so asking Claude
// for them twice is over. Passwords are encrypted with AES-256-GCM; the key lives in ~/.config/react-scan-lens/
// credentials.key (0600) and never leaves this machine, so the MySQL mirror only holds ciphertext. Production ones
// are marked and never handed to an agent in clear: it has to ask you.
import { createCipheriv, createDecipheriv, randomBytes, randomUUID } from "node:crypto";
import { chmodSync, existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
import { homedir } from "node:os";
import { join } from "node:path";
import { createSdkMcpServer, tool } from "@anthropic-ai/claude-agent-sdk";

const { z } = await import(pathToFileURL(createRequire(import.meta.resolve("@anthropic-ai/claude-agent-sdk")).resolve("zod")).href);

const CONFIG_DIRECTORY = join(homedir(), ".config", "react-scan-lens");
const KEY_FILE = join(CONFIG_DIRECTORY, "credentials.key");
const STORE_FILE = join(CONFIG_DIRECTORY, "credentials.json");

const readKey = () => {
  mkdirSync(CONFIG_DIRECTORY, { recursive: true });
  if (!existsSync(KEY_FILE)) {
    writeFileSync(KEY_FILE, randomBytes(32).toString("base64"), { mode: 0o600 });
    chmodSync(KEY_FILE, 0o600);
  }
  return Buffer.from(readFileSync(KEY_FILE, "utf8").trim(), "base64");
};
const encrypt = (plain) => {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", readKey(), iv);
  const data = Buffer.concat([cipher.update(String(plain), "utf8"), cipher.final()]);
  return { iv: iv.toString("base64"), tag: cipher.getAuthTag().toString("base64"), data: data.toString("base64") };
};
const decrypt = (secret) => {
  try {
    const decipher = createDecipheriv("aes-256-gcm", readKey(), Buffer.from(secret.iv, "base64"));
    decipher.setAuthTag(Buffer.from(secret.tag, "base64"));
    return Buffer.concat([decipher.update(Buffer.from(secret.data, "base64")), decipher.final()]).toString("utf8");
  } catch {
    return null;
  }
};
// Sync: todas las PCs usan la misma llave. Al adoptar la que llegó de otra PC, lo cifrado acá con la anterior
// (credenciales, el token de Tareas, la llave de Doop) se vuelve a cifrar con la nueva antes de cambiarla.
const SEALED_FILES = ["credentials.json", "tareas.json", "doop.json"].map((name) => join(CONFIG_DIRECTORY, name));
const isSealed = (value) => value && typeof value === "object" && typeof value.iv === "string" && typeof value.tag === "string" && typeof value.data === "string";
export const credentialsKeyText = () => readKey().toString("base64");
export const adoptCredentialsKey = (text) => {
  const next = Buffer.from(String(text), "base64");
  if (next.length !== 32 || next.equals(readKey())) return false;
  const reseal = (value) => {
    if (Array.isArray(value)) return value.map(reseal);
    if (!value || typeof value !== "object") return value;
    if (isSealed(value)) {
      const plain = decrypt(value);
      if (plain === null) return value;
      const iv = randomBytes(12);
      const cipher = createCipheriv("aes-256-gcm", next, iv);
      const data = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
      return { ...value, iv: iv.toString("base64"), tag: cipher.getAuthTag().toString("base64"), data: data.toString("base64") };
    }
    return Object.fromEntries(Object.entries(value).map(([key, entry]) => [key, reseal(entry)]));
  };
  const resealed = SEALED_FILES.filter((file) => existsSync(file)).map((file) => [file, reseal(JSON.parse(readFileSync(file, "utf8")))]);
  for (const [file, value] of resealed) {
    const temporary = `${file}.${process.pid}.tmp`;
    writeFileSync(temporary, `${JSON.stringify(value, null, 2)}\n`, { mode: 0o600 });
    renameSync(temporary, file);
  }
  writeFileSync(KEY_FILE, text, { mode: 0o600 });
  chmodSync(KEY_FILE, 0o600);
  return true;
};

// other integrations (Tareas) keep their tokens with the same key
export const encryptSecret = encrypt;
export const decryptSecret = decrypt;

const readStore = () => {
  try {
    const parsed = JSON.parse(readFileSync(STORE_FILE, "utf8"));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};
const writeStore = (entries) => {
  mkdirSync(CONFIG_DIRECTORY, { recursive: true });
  const temporary = `${STORE_FILE}.${process.pid}.tmp`;
  writeFileSync(temporary, `${JSON.stringify(entries, null, 2)}\n`, { mode: 0o600 });
  renameSync(temporary, STORE_FILE);
};

const originOf = (value) => {
  try {
    return new URL(value).origin;
  } catch {
    return "";
  }
};
// What the UI sees: everything but the password.
const LOCAL_URL = /^https?:\/\/(localhost|127\.0\.0\.1|0\.0\.0\.0|[\w.-]+\.local|[\w.-]+\.test|[\w.-]+\.localhost)(:\d+)?(\/|$)/i;
const envOf = (entry) => (entry.env === "prod" || entry.env === "local" ? entry.env : LOCAL_URL.test(entry.url ?? "") || !entry.url ? "local" : "prod");
// What the extension captured with a login: the site's name and its favicon as a small data: image (shown as an <img>,
// so even an SVG can't run anything), kept with the login so nothing is fetched from the site to show it.
const MAX_ICON_CHARS = 48_000;
const cleanIcon = (value) => (typeof value === "string" && value.length <= MAX_ICON_CHARS && /^data:image\/(png|x-icon|vnd\.microsoft\.icon|svg\+xml|jpeg|gif|webp);base64,[A-Za-z0-9+/=]+$/.test(value) ? value : null);
const cleanSiteName = (value) => (typeof value === "string" && value.trim() ? value.trim().replace(/\s+/g, " ").slice(0, 80) : null);
const publicEntry = (entry) => ({ id: entry.id, label: entry.label, url: entry.url, origin: originOf(entry.url), username: entry.username, env: envOf(entry), source: entry.source, siteName: entry.siteName ?? null, icon: entry.icon ?? null, createdAt: entry.createdAt, updatedAt: entry.updatedAt });

export const listCredentials = (workspaceId) => readStore().filter((entry) => entry.workspaceId === workspaceId).map(publicEntry);

export const saveCredential = (workspaceId, { label, url, username, password, env, source = "tu" }) => {
  const cleanUser = String(username ?? "").trim().slice(0, 200);
  const cleanPassword = String(password ?? "");
  if (!cleanUser || !cleanPassword) throw new Error("Falta el usuario o la contraseña");
  const cleanUrl = String(url ?? "").trim();
  if (cleanUrl && !/^https?:\/\/\S+$/i.test(cleanUrl)) throw new Error("La URL tiene que empezar con http:// o https://");
  const entries = readStore();
  const now = Date.now();
  // Same login for the same place is updated, not duplicated.
  const existing = entries.find((entry) => entry.workspaceId === workspaceId && entry.username === cleanUser && originOf(entry.url) === originOf(cleanUrl));
  const next = {
    id: existing?.id ?? randomUUID().slice(0, 8),
    workspaceId,
    label: String(label ?? "").trim().slice(0, 60) || existing?.label || cleanUser,
    url: cleanUrl,
    username: cleanUser,
    secret: encrypt(cleanPassword),
    env: env === "prod" || env === "local" ? env : LOCAL_URL.test(cleanUrl) || !cleanUrl ? "local" : "prod",
    source: source === "claude" ? "claude" : "tu",
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
  };
  writeStore([...entries.filter((entry) => entry.id !== next.id), next]);
  return publicEntry(next);
};

export const deleteCredential = (workspaceId, id) => writeStore(readStore().filter((entry) => !(entry.workspaceId === workspaceId && entry.id === id)));

export const revealCredential = (workspaceId, id) => {
  const entry = readStore().find((candidate) => candidate.workspaceId === workspaceId && candidate.id === id);
  return entry ? decrypt(entry.secret) : null;
};

// For the Lens toolbar: only the logins whose URL is on the very origin asking for them.
export const credentialsForOrigin = (workspaceId, origin) =>
  readStore()
    .filter((entry) => entry.workspaceId === workspaceId && originOf(entry.url) === origin)
    .map((entry) => ({ ...publicEntry(entry), password: decrypt(entry.secret) }))
    .filter((entry) => entry.password !== null);

// ── The vault (Ajustes → Contraseñas): every login, the workspaces' and your personal ones (workspaceId null). ──────
export const listVault = () => readStore().map((entry) => ({ ...publicEntry(entry), workspaceId: entry.workspaceId ?? null, notes: entry.notes ?? "" }));

// Creates, or edits the one with this id. Editing without a password keeps the one it had.
export const saveVaultEntry = ({ id, workspaceId = null, label, url, username, password, env, notes, siteName, icon }) => {
  const entries = readStore();
  const existing = id ? entries.find((entry) => entry.id === id) : null;
  if (id && !existing) throw new Error("Ese login ya no existe");
  const cleanUser = String(username ?? "").trim().slice(0, 200);
  const cleanPassword = String(password ?? "");
  if (!cleanUser) throw new Error("Falta el usuario");
  if (!cleanPassword && !existing) throw new Error("Falta la contraseña");
  const cleanUrl = String(url ?? "").trim();
  if (cleanUrl && !/^https?:\/\/\S+$/i.test(cleanUrl)) throw new Error("La URL tiene que empezar con http:// o https://");
  const now = Date.now();
  const next = {
    ...(existing ?? {}),
    id: existing?.id ?? randomUUID().slice(0, 8),
    workspaceId: workspaceId || null,
    label: String(label ?? "").trim().slice(0, 60) || cleanUser,
    url: cleanUrl,
    username: cleanUser,
    secret: cleanPassword ? encrypt(cleanPassword) : existing.secret,
    env: env === "prod" || env === "local" ? env : LOCAL_URL.test(cleanUrl) || !cleanUrl ? "local" : "prod",
    notes: String(notes ?? existing?.notes ?? "").slice(0, 2000),
    siteName: cleanSiteName(siteName) ?? existing?.siteName ?? null,
    icon: cleanIcon(icon) ?? existing?.icon ?? null,
    source: existing?.source ?? "tu",
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
  };
  writeStore([...entries.filter((entry) => entry.id !== next.id), next]);
  return { ...publicEntry(next), workspaceId: next.workspaceId, notes: next.notes };
};

export const deleteVaultEntry = (id) => writeStore(readStore().filter((entry) => entry.id !== id));

export const revealVaultEntry = (id) => {
  const entry = readStore().find((candidate) => candidate.id === id);
  return entry ? decrypt(entry.secret) : null;
};

// The extension's view of a page: a saved login belongs to it when the host is the same (www. or not) on the same
// port. Never a parent or sibling domain, so a login for one site can't be offered to another.
const hostKey = (value) => {
  try {
    const parsed = new URL(value);
    return `${parsed.hostname.replace(/^www\./, "")}:${parsed.port}`;
  } catch {
    return "";
  }
};
const isForPage = (entry, pageOrigin) => Boolean(entry.url) && hostKey(entry.url) === hostKey(pageOrigin);

// What the extension may list for a page: who and what, never the password.
export const vaultMatchesFor = (pageOrigin) =>
  readStore()
    .filter((entry) => isForPage(entry, pageOrigin))
    .map((entry) => ({ id: entry.id, label: entry.label, username: entry.username, siteName: entry.siteName ?? null, icon: entry.icon ?? null, workspaceId: entry.workspaceId ?? null, needsConfirm: Boolean(entry.workspaceId) && envOf(entry) === "prod" }));

// The password for one chosen login, only on its own page.
export const vaultFillFor = (id, pageOrigin) => {
  const entry = readStore().find((candidate) => candidate.id === id);
  if (!entry || !isForPage(entry, pageOrigin)) return null;
  const password = decrypt(entry.secret);
  return password === null ? null : { username: entry.username, password, needsConfirm: Boolean(entry.workspaceId) && envOf(entry) === "prod" };
};

// A login typed on a page: the one already saved for that site and user gets the new password, else a personal one.
export const saveFromPage = ({ pageOrigin, username, password, siteName, icon }) => {
  const existing = readStore().find((entry) => isForPage(entry, pageOrigin) && entry.username === String(username ?? "").trim());
  if (existing) {
    if (decrypt(existing.secret) === password) return { entry: { ...publicEntry(existing), workspaceId: existing.workspaceId ?? null }, isUpdate: false, isSame: true };
    return { entry: saveVaultEntry({ ...existing, workspaceId: existing.workspaceId ?? null, password, siteName, icon }), isUpdate: true, isSame: false };
  }
  const label = cleanSiteName(siteName) ?? hostKey(pageOrigin).replace(/:$/, "");
  return { entry: saveVaultEntry({ workspaceId: null, label, url: pageOrigin, username, password, siteName, icon }), isUpdate: false, isSame: false };
};

// Whether a page already has this exact login, so the extension doesn't offer to save it again.
export const isSavedOnPage = (pageOrigin, username, password) => readStore().some((entry) => isForPage(entry, pageOrigin) && entry.username === username && decrypt(entry.secret) === password);

// One CSV line into its fields: quotes, doubled quotes and commas inside quotes.
const csvRows = (text) => {
  const rows = [];
  let row = [];
  let field = "";
  let isQuoted = false;
  for (let index = 0; index < text.length; index++) {
    const char = text[index];
    if (isQuoted) {
      if (char === '"' && text[index + 1] === '"') {
        field += '"';
        index++;
      } else if (char === '"') isQuoted = false;
      else field += char;
    } else if (char === '"') isQuoted = true;
    else if (char === ",") {
      row.push(field);
      field = "";
    } else if (char === "\n" || char === "\r") {
      if (char === "\r" && text[index + 1] === "\n") index++;
      row.push(field);
      if (row.some((cell) => cell !== "")) rows.push(row);
      row = [];
      field = "";
    } else field += char;
  }
  row.push(field);
  if (row.some((cell) => cell !== "")) rows.push(row);
  return rows;
};

// Bitwarden's export (login_uri, login_username, login_password, name, notes) or Chrome's / Firefox's (url, username,
// password, name, note). Everything lands in the personal vault; a login already there (same site and user) updates.
export const importVaultCsv = (text) => {
  const [header = [], ...rows] = csvRows(String(text ?? ""));
  const column = (...names) => header.findIndex((cell) => names.includes(cell.trim().toLowerCase()));
  const at = { url: column("login_uri", "url"), username: column("login_username", "username"), password: column("login_password", "password"), label: column("name", "title"), notes: column("notes", "note") };
  if (at.username < 0 || at.password < 0) throw new Error("No reconozco el CSV: falta la columna del usuario o de la contraseña");
  const entries = readStore();
  let added = 0;
  let updated = 0;
  let skipped = 0;
  for (const cells of rows) {
    const username = (cells[at.username] ?? "").trim();
    const password = cells[at.password] ?? "";
    const rawUrl = (cells[at.url] ?? "").trim().split(/\s+/)[0] ?? "";
    const url = /^https?:\/\//i.test(rawUrl) ? rawUrl : "";
    if (!username || !password) {
      skipped++;
      continue;
    }
    const existing = entries.find((entry) => (entry.workspaceId ?? null) === null && entry.username === username && originOf(entry.url) === originOf(url));
    const now = Date.now();
    const next = {
      id: existing?.id ?? randomUUID().slice(0, 8),
      workspaceId: null,
      label: (cells[at.label] ?? "").trim().slice(0, 60) || originOf(url).replace(/^https?:\/\//, "") || username,
      url,
      username,
      secret: encrypt(password),
      env: LOCAL_URL.test(url) || !url ? "local" : "prod",
      notes: ((at.notes >= 0 ? cells[at.notes] ?? "" : "") || existing?.notes || "").slice(0, 2000),
      source: "tu",
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    };
    if (existing) {
      entries.splice(entries.indexOf(existing), 1, next);
      updated++;
    } else {
      entries.push(next);
      added++;
    }
  }
  writeStore(entries);
  return { added, updated, skipped };
};

export const CREDENTIALS_RULES = `Credenciales: este workspace guarda sus logins (los de prueba del entorno local y los de producción) con las herramientas del servidor "credenciales".
- Cuando crees, encuentres o le pases al usuario un login, guárdalo con guardar_credencial (para qué es, URL, usuario, contraseña) y dile en una línea que quedó guardado. No repitas la contraseña en el chat.
- Si necesitas entrar al entorno local, mira primero ver_credenciales.
- Las de producción las ves sin contraseña: si de verdad necesitas entrar a producción, pídesela al usuario y confirma antes de tocar nada.`;

export const credentialsServer = (workspaceId, onChange = () => {}) =>
  createSdkMcpServer({
    name: "credenciales",
    version: "1.0.0",
    tools: [
      tool(
        "guardar_credencial",
        "Guarda (o actualiza) un login de este workspace, local o de producción. La contraseña queda cifrada.",
        {
          label: z.string().describe("Para qué es: «Panel · probador», «Admin»…"),
          url: z.string().describe("URL donde se usa, ej. http://localhost:3010/login o https://app.wasin.ai/login"),
          username: z.string().describe("Usuario o email"),
          password: z.string().describe("Contraseña"),
          env: z.enum(["local", "prod"]).optional().describe("local o prod; si no lo pones se deduce de la URL"),
        },
        async ({ label, url, username, password, env }) => {
          try {
            const saved = saveCredential(workspaceId, { label, url, username, password, env, source: "claude" });
            onChange();
            return { content: [{ type: "text", text: `Guardado el login «${saved.label}» (${saved.username}) para ${saved.origin || "este workspace"}.` }] };
          } catch (error) {
            return { content: [{ type: "text", text: `No lo guardé: ${error.message}` }], isError: true };
          }
        },
      ),
      tool("ver_credenciales", "Lista los logins guardados en este workspace: los locales con su contraseña, los de producción sin ella.", {}, async () => {
        const entries = readStore().filter((entry) => entry.workspaceId === workspaceId);
        // Production passwords never go to an agent: it gets the login without it and has to ask.
        return { content: [{ type: "text", text: entries.length ? entries.map((entry) => `- [${envOf(entry) === "prod" ? "PROD" : "local"}] ${entry.label}: ${entry.url || "(sin URL)"} · ${entry.username} · ${envOf(entry) === "prod" ? "(contraseña de producción: pídesela al usuario)" : decrypt(entry.secret) ?? "(no se pudo descifrar)"}`).join("\n") : "No hay logins guardados." }] };
      }),
    ],
  });
