// Envs: the .env files of each workspace, kept in Ajustes → Contraseñas so every PC can have them. Unlike the
// passwords (credentials.mjs, encrypted with a key that never leaves this PC), envs travel through Lens Sync, so they
// are encrypted with a key that comes from a passphrase you pick: the same passphrase on every PC gives the same key,
// and Lens Sync only ever sees ciphertext. The key derived from it is kept in envs.key (0600) so you type it once per
// PC; envs.json (synced) holds the salt, a check value to tell a wrong passphrase apart, and each encrypted file.
import { createCipheriv, createDecipheriv, createHmac, randomBytes, randomUUID, scryptSync } from "node:crypto";
import { chmodSync, copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, statSync, unlinkSync, writeFileSync } from "node:fs";
import { homedir, hostname } from "node:os";
import { dirname, join, relative, resolve, sep } from "node:path";

const CONFIG_DIRECTORY = join(homedir(), ".config", "react-scan-lens");
const STORE_FILE = join(CONFIG_DIRECTORY, "envs.json");
const KEY_FILE = join(CONFIG_DIRECTORY, "envs.key");
// The record with the salt and the check value travels like any other, under this id.
const KEY_RECORD_ID = "llave";
const CHECK_TEXT = "envs-de-workspaces";
const SCRYPT_OPTIONS = { N: 1 << 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };
const MIN_PASSPHRASE_LENGTH = 8;
const MAX_ENV_BYTES = 256 * 1024;
// Llaves y archivos (a service-account JSON, a google-services.json, a .pem): they ride in the same store, encrypted
// with the same passphrase; the bytes go as base64 inside the ciphertext. Kept small: every PC pulls them whole.
const FILE_KIND = "archivo";
const MAX_FILE_BYTES = 384 * 1024;
const SCAN_DEPTH = 3;
const SKIPPED_FOLDERS = new Set(["node_modules", ".git", "vendor", "dist", "build", ".next", ".nuxt", ".venv", "venv", "__pycache__", ".turbo", ".cache", "coverage", "target"]);
// .env, .env.local, .env.production, app.env… but not the templates that are already in the repo.
const isEnvName = (name) => (/^\.env(\.[\w.-]+)?$/.test(name) || /^[\w.-]+\.env$/.test(name)) && !/(example|sample|template|dist|defaults)$/i.test(name) && !/\.(antes-|bak|old|orig)/i.test(name);

class EnvsError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

// ── Store ──────────────────────────────────────────────────────────────────────────────────────────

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
const keyRecord = () => readStore().find((entry) => entry.id === KEY_RECORD_ID) ?? null;
const envEntries = () => readStore().filter((entry) => entry.id !== KEY_RECORD_ID);

// ── Key ────────────────────────────────────────────────────────────────────────────────────────────

const encryptWith = (key, plain) => {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const data = Buffer.concat([cipher.update(String(plain), "utf8"), cipher.final()]);
  return { iv: iv.toString("base64"), tag: cipher.getAuthTag().toString("base64"), data: data.toString("base64") };
};
const decryptWith = (key, secret) => {
  try {
    const decipher = createDecipheriv("aes-256-gcm", key, Buffer.from(secret.iv, "base64"));
    decipher.setAuthTag(Buffer.from(secret.tag, "base64"));
    return Buffer.concat([decipher.update(Buffer.from(secret.data, "base64")), decipher.final()]).toString("utf8");
  } catch {
    return null;
  }
};
const deriveKey = (passphrase, salt) => scryptSync(String(passphrase).normalize("NFC"), Buffer.from(salt, "base64"), 32, SCRYPT_OPTIONS);

// The key saved on this PC only counts if it opens the check value of the synced record: after the passphrase is
// changed on another PC, this one asks for it again instead of writing envs nobody else can open.
const localKey = () => {
  const record = keyRecord();
  if (!record || !existsSync(KEY_FILE)) return null;
  const key = Buffer.from(readFileSync(KEY_FILE, "utf8").trim(), "base64");
  return key.length === 32 && decryptWith(key, record.check) === CHECK_TEXT ? key : null;
};
const requireKey = () => {
  const key = localKey();
  if (!key) throw new EnvsError(409, keyRecord() ? "Escribe la frase de tus envs en esta PC" : "Primero elige la frase de tus envs");
  return key;
};
const saveLocalKey = (key) => {
  mkdirSync(CONFIG_DIRECTORY, { recursive: true });
  writeFileSync(KEY_FILE, key.toString("base64"), { mode: 0o600 });
  chmodSync(KEY_FILE, 0o600);
};

// First PC: picks the passphrase (makes the salt and the check value). The others: type the same one.
export const setEnvsPassphrase = (passphrase) => {
  const text = String(passphrase ?? "");
  if (text.length < MIN_PASSPHRASE_LENGTH) throw new EnvsError(400, `La frase necesita al menos ${MIN_PASSPHRASE_LENGTH} caracteres`);
  const record = keyRecord();
  if (record) {
    const key = deriveKey(text, record.salt);
    if (decryptWith(key, record.check) !== CHECK_TEXT) throw new EnvsError(403, "No es la frase que pusiste en tus otras PCs");
    saveLocalKey(key);
    return envsStatus();
  }
  const salt = randomBytes(16).toString("base64");
  const key = deriveKey(text, salt);
  writeStore([{ id: KEY_RECORD_ID, salt, check: encryptWith(key, CHECK_TEXT), createdAt: Date.now() }, ...envEntries()]);
  saveLocalKey(key);
  return envsStatus();
};

export const forgetEnvsKey = () => {
  if (existsSync(KEY_FILE)) unlinkSync(KEY_FILE);
  return envsStatus();
};

// ── Envs ───────────────────────────────────────────────────────────────────────────────────────────

const countVariables = (content) => content.split(/\r?\n/).filter((line) => /^\s*(export\s+)?[A-Za-z_][\w.-]*\s*=/.test(line)).length;
// Two PCs compare contents without decrypting each other's: the same text gives the same short HMAC with the key.
const createHmacHex = (key, content) => createHmac("sha256", key).update(content, "utf8").digest("hex").slice(0, 16);
const fingerprint = (content) => {
  const key = localKey();
  return key ? createHmacHex(key, content) : null;
};

const publicEntry = (entry) => ({
  id: entry.id,
  workspaceId: entry.workspaceId ?? null,
  path: entry.path,
  kind: entry.kind === FILE_KIND ? FILE_KIND : "env",
  mime: entry.mime ?? null,
  variables: entry.variables ?? 0,
  bytes: entry.bytes ?? 0,
  hash: entry.hash ?? null,
  device: entry.device ?? "",
  updatedAt: entry.updatedAt ?? 0,
});

// Para el sync: la llave de las credenciales viaja cifrada con la de los envs (null si esta PC no tiene la frase).
export const sealWithEnvsKey = (plain) => {
  const key = localKey();
  return key ? encryptWith(key, plain) : null;
};
export const openWithEnvsKey = (secret) => {
  const key = localKey();
  return key && secret ? decryptWith(key, secret) : null;
};

export const envsStatus = () => {
  const hasPassphrase = Boolean(keyRecord());
  return { hasPassphrase, isUnlocked: hasPassphrase && Boolean(localKey()), envs: envEntries().map(publicEntry) };
};

// The file inside the workspace folder, never outside it (a path like ../../.ssh/config is refused).
const resolveInside = (folder, filePath) => {
  const root = resolve(folder);
  const full = resolve(root, String(filePath ?? ""));
  if (!full.startsWith(root + sep)) throw new EnvsError(400, "Ese archivo no está dentro del workspace");
  return full;
};
const cleanPath = (filePath) => String(filePath ?? "").trim().replace(/\\/g, "/").replace(/^\.\/+/, "");

// The .env files of a workspace folder, with whether each one is already saved and if it changed since.
export const scanWorkspaceEnvs = (workspace) => {
  if (!workspace?.path || !existsSync(workspace.path)) throw new EnvsError(404, "La carpeta de ese workspace no está en esta PC");
  const found = [];
  const walk = (folder, depth) => {
    let items = [];
    try {
      items = readdirSync(folder, { withFileTypes: true });
    } catch {
      return;
    }
    for (const item of items) {
      const full = join(folder, item.name);
      if (item.isDirectory()) {
        if (depth < SCAN_DEPTH && !SKIPPED_FOLDERS.has(item.name)) walk(full, depth + 1);
      } else if (item.isFile() && isEnvName(item.name)) {
        const size = statSync(full).size;
        if (size <= MAX_ENV_BYTES) found.push({ path: relative(workspace.path, full).split(sep).join("/"), full, size });
      }
    }
  };
  walk(workspace.path, 0);
  const saved = envEntries().filter((entry) => entry.workspaceId === workspace.id);
  return found
    .sort((first, second) => first.path.localeCompare(second.path))
    .map(({ path, full, size }) => {
      const entry = saved.find((candidate) => candidate.path === path);
      const hash = entry ? fingerprint(readFileSync(full, "utf8")) : null;
      return { path, bytes: size, savedId: entry?.id ?? null, state: !entry ? "nuevo" : hash && hash === entry.hash ? "igual" : "cambio" };
    });
};

const upsert = ({ workspaceId, path, content, file = null }) => {
  const key = requireKey();
  if (!file && Buffer.byteLength(content, "utf8") > MAX_ENV_BYTES) throw new EnvsError(413, "Ese archivo es demasiado grande para un .env");
  const entries = readStore();
  const isFile = (entry) => entry.kind === FILE_KIND;
  const existing = entries.find((entry) => entry.id !== KEY_RECORD_ID && entry.workspaceId === workspaceId && entry.path === path && isFile(entry) === Boolean(file));
  const next = {
    id: existing?.id ?? randomUUID(),
    workspaceId,
    path,
    ...(file ? { kind: FILE_KIND, mime: file.mime } : {}),
    secret: encryptWith(key, content),
    hash: createHmacHex(key, content),
    variables: file ? 0 : countVariables(content),
    bytes: file ? file.bytes : Buffer.byteLength(content, "utf8"),
    device: hostname(),
    createdAt: existing?.createdAt ?? Date.now(),
    updatedAt: Date.now(),
  };
  writeStore(existing ? entries.map((entry) => (entry.id === existing.id ? next : entry)) : [...entries, next]);
  return publicEntry(next);
};

// From the workspace folder on this PC.
export const saveWorkspaceEnv = (workspace, filePath) => {
  if (!workspace?.path || !existsSync(workspace.path)) throw new EnvsError(404, "La carpeta de ese workspace no está en esta PC");
  const path = cleanPath(filePath);
  const full = resolveInside(workspace.path, path);
  if (!existsSync(full)) throw new EnvsError(404, `No encontré ${path} en ${workspace.name}`);
  return upsert({ workspaceId: workspace.id, path, content: readFileSync(full, "utf8") });
};

// Pasted by hand (an env with no workspace, or one that lives somewhere else).
export const saveEnvText = ({ workspaceId = null, path, content }) => {
  const cleaned = cleanPath(path);
  if (!cleaned) throw new EnvsError(400, "Ponle un nombre (por ejemplo .env o backend/.env)");
  return upsert({ workspaceId, path: cleaned, content: String(content ?? "") });
};

// A key or file uploaded by hand: `data` is its bytes in base64. Same name in the same workspace replaces it.
export const saveEnvFile = ({ workspaceId = null, name, mime, data }) => {
  const path = cleanPath(name).split("/").pop();
  if (!path || path === "." || path === "..") throw new EnvsError(400, "Ese archivo no tiene nombre");
  const base64 = String(data ?? "").replace(/\s+/g, "");
  if (!/^[A-Za-z0-9+/]*={0,2}$/.test(base64)) throw new EnvsError(400, "Ese archivo llegó dañado");
  const bytes = Buffer.from(base64, "base64").length;
  if (!bytes) throw new EnvsError(400, "Ese archivo está vacío");
  if (bytes > MAX_FILE_BYTES) throw new EnvsError(413, `Ese archivo pesa más de ${MAX_FILE_BYTES / 1024} KB`);
  return upsert({ workspaceId, path, content: base64, file: { mime: String(mime || "application/octet-stream").slice(0, 100), bytes } });
};

export const revealEnv = (id) => {
  const key = requireKey();
  const entry = envEntries().find((candidate) => candidate.id === id);
  if (!entry) throw new EnvsError(404, "Ese env ya no existe");
  const content = decryptWith(key, entry.secret);
  if (content === null) throw new EnvsError(409, "Ese env se guardó con otra frase");
  return content;
};

// Writes it back into the workspace folder on this PC. If a different file is already there, it's kept next to it.
export const restoreEnv = (id, workspace) => {
  const content = revealEnv(id);
  const entry = envEntries().find((candidate) => candidate.id === id);
  if (!workspace?.path || !existsSync(workspace.path)) throw new EnvsError(404, "La carpeta de ese workspace no está en esta PC");
  const full = resolveInside(workspace.path, entry.path);
  // A key or file is base64 inside the ciphertext: it goes back to disk as its bytes.
  const bytes = entry.kind === FILE_KIND ? Buffer.from(content, "base64") : Buffer.from(content, "utf8");
  let backup = null;
  if (existsSync(full)) {
    if (readFileSync(full).equals(bytes)) return { path: entry.path, written: false, backup: null };
    backup = `${entry.path}.antes-${new Date().toISOString().slice(0, 10)}-${Date.now() % 100000}`;
    copyFileSync(full, resolveInside(workspace.path, backup));
  }
  mkdirSync(dirname(full), { recursive: true });
  writeFileSync(full, bytes, { mode: 0o600 });
  return { path: entry.path, written: true, backup };
};

export const deleteEnv = (id) => {
  if (id === KEY_RECORD_ID) throw new EnvsError(400, "Eso no es un env");
  writeStore(readStore().filter((entry) => entry.id !== id));
};

export { EnvsError };
