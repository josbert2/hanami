// The vault's locks. Linking an extension: Ajustes shows a 6-digit code (2 minutes, 5 tries), the extension sends it
// and gets a token; only its SHA-256 is kept, next to the extension's origin, so a copied file opens nothing. An
// optional PIN (scrypt) locks the vault after a while without use, for the extension and for Ajustes alike. Kept in
// its own file, never in the MySQL mirror: it belongs to this machine.
import { createHash, randomBytes, randomInt, scryptSync, timingSafeEqual } from "node:crypto";
import { chmodSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

const CONFIG_DIRECTORY = join(homedir(), ".config", "react-scan-lens");
const AUTH_FILE = join(CONFIG_DIRECTORY, "vault-auth.json");
const PAIR_CODE_MS = 2 * 60 * 1000;
const PAIR_CODE_TRIES = 5;
const UNLOCK_IDLE_MS = 15 * 60 * 1000;
const PIN_TRIES = 5;
const PIN_COOLDOWN_MS = 60 * 1000;
const MIN_PIN_LENGTH = 4;

const readAuth = () => {
  try {
    const parsed = JSON.parse(readFileSync(AUTH_FILE, "utf8"));
    return { pin: parsed.pin ?? null, extensions: Array.isArray(parsed.extensions) ? parsed.extensions : [] };
  } catch {
    return { pin: null, extensions: [] };
  }
};
const writeAuth = (auth) => {
  mkdirSync(CONFIG_DIRECTORY, { recursive: true });
  const temporary = `${AUTH_FILE}.${process.pid}.tmp`;
  writeFileSync(temporary, `${JSON.stringify(auth, null, 2)}\n`, { mode: 0o600 });
  renameSync(temporary, AUTH_FILE);
  chmodSync(AUTH_FILE, 0o600);
};
const sha256 = (text) => createHash("sha256").update(text).digest("hex");
const hashPin = (pin, salt) => scryptSync(String(pin), salt, 32).toString("hex");
const equalHex = (first, second) => first.length === second.length && timingSafeEqual(Buffer.from(first, "hex"), Buffer.from(second, "hex"));

// ── Lock ──────────────────────────────────────────────────────────────────────────────────────────────────────────
let unlockedUntil = 0;
let pinFailures = { count: 0, until: 0 };

export const hasPin = () => Boolean(readAuth().pin);
export const isLocked = () => hasPin() && Date.now() > unlockedUntil;
// Any use while unlocked pushes the auto-lock back.
export const touchUnlock = () => {
  if (!isLocked()) unlockedUntil = Date.now() + UNLOCK_IDLE_MS;
};
export const lockVault = () => {
  unlockedUntil = 0;
};

export const unlockVault = (pin) => {
  const { pin: saved } = readAuth();
  if (!saved) return { ok: true };
  if (Date.now() < pinFailures.until) return { ok: false, error: "Demasiados intentos: espera un minuto" };
  if (!equalHex(hashPin(pin, saved.salt), saved.hash)) {
    pinFailures.count += 1;
    if (pinFailures.count >= PIN_TRIES) pinFailures = { count: 0, until: Date.now() + PIN_COOLDOWN_MS };
    return { ok: false, error: "PIN incorrecto" };
  }
  pinFailures = { count: 0, until: 0 };
  unlockedUntil = Date.now() + UNLOCK_IDLE_MS;
  return { ok: true };
};

// Setting, changing or removing the PIN asks for the current one when there is one.
export const setPin = ({ currentPin, newPin }) => {
  const auth = readAuth();
  if (auth.pin && !equalHex(hashPin(currentPin ?? "", auth.pin.salt), auth.pin.hash)) return { ok: false, error: "El PIN actual no coincide" };
  if (newPin && String(newPin).length < MIN_PIN_LENGTH) return { ok: false, error: `El PIN tiene que tener al menos ${MIN_PIN_LENGTH} caracteres` };
  const salt = randomBytes(16).toString("hex");
  writeAuth({ ...auth, pin: newPin ? { salt, hash: hashPin(newPin, salt) } : null });
  unlockedUntil = newPin ? Date.now() + UNLOCK_IDLE_MS : 0;
  return { ok: true };
};

export const lockStatus = () => ({ hasPin: hasPin(), isLocked: isLocked(), unlockedUntil: isLocked() ? 0 : unlockedUntil });

// ── Linking the extension ─────────────────────────────────────────────────────────────────────────────────────────
let pairCode = null;

export const newPairCode = () => {
  pairCode = { code: String(randomInt(0, 1_000_000)).padStart(6, "0"), expiresAt: Date.now() + PAIR_CODE_MS, tries: 0 };
  return { code: pairCode.code, expiresAt: pairCode.expiresAt };
};

export const pairExtension = (code, origin, name) => {
  if (!/^chrome-extension:\/\/[a-p]{32}$/.test(origin ?? "")) return { ok: false, error: "Solo se vincula una extensión" };
  if (!pairCode || Date.now() > pairCode.expiresAt) return { ok: false, error: "El código venció: genera otro en Ajustes → Contraseñas" };
  pairCode.tries += 1;
  if (pairCode.tries > PAIR_CODE_TRIES) {
    pairCode = null;
    return { ok: false, error: "Demasiados intentos: genera otro código" };
  }
  if (String(code ?? "").trim() !== pairCode.code) return { ok: false, error: "Código incorrecto" };
  pairCode = null;
  const token = randomBytes(32).toString("base64url");
  const auth = readAuth();
  const extension = { id: randomBytes(4).toString("hex"), origin, name: String(name ?? "Extensión").slice(0, 60), tokenHash: sha256(token), createdAt: Date.now(), lastUsedAt: Date.now() };
  writeAuth({ ...auth, extensions: [...auth.extensions.filter((candidate) => candidate.origin !== origin), extension] });
  return { ok: true, token };
};

// The extension asking: its token, and when the request carries an Origin, the one it was linked from. Its service
// worker sends no Origin on GET; a web page can't send an Authorization header without the browser adding one.
export const extensionFor = (request) => {
  const token = (request.headers.authorization ?? "").replace(/^Bearer\s+/i, "");
  const origin = request.headers.origin ?? "";
  if (!token) return null;
  const auth = readAuth();
  const tokenHash = sha256(token);
  const extension = auth.extensions.find((candidate) => (!origin || candidate.origin === origin) && equalHex(candidate.tokenHash, tokenHash));
  if (!extension) return null;
  extension.lastUsedAt = Date.now();
  writeAuth(auth);
  return extension;
};

export const listExtensions = () => readAuth().extensions.map(({ id, origin, name, createdAt, lastUsedAt }) => ({ id, origin, name, createdAt, lastUsedAt }));
export const unlinkExtension = (id) => {
  const auth = readAuth();
  writeAuth({ ...auth, extensions: auth.extensions.filter((candidate) => candidate.id !== id) });
};
