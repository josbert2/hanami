// Profiles: a Claude account, its workspaces and (optionally) its own look. "Principal" is the account Claude Code
// already uses. A profile with another account gets its own Claude config folder (CLAUDE_CONFIG_DIR) holding only
// its login; everything else (sessions, settings, CLAUDE.md, agents, skills, hooks…) is linked to ~/.claude, so the
// same projects and history are visible from every profile. Runs use the account of the active profile.
import { randomUUID } from "node:crypto";
import { selectedAccountDir } from "./claude-accounts.mjs";
import { existsSync, lstatSync, mkdirSync, readFileSync, renameSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

const CONFIG_DIR = join(homedir(), ".config", "react-scan-lens");
const PROFILES_FILE = join(CONFIG_DIR, "profiles.json");
export const ACCOUNTS_DIR = join(CONFIG_DIR, "claude-profiles");
const MAIN_CLAUDE_DIR = join(homedir(), ".claude");
// Shared with the main install so a second account sees the same sessions and setup. Never the credentials.
const SHARED_ENTRIES = ["projects", "settings.json", "settings.local.json", "CLAUDE.md", "agents", "commands", "skills", "plugins", "hooks", "keybindings.json", "output-styles", "todos", "shell-snapshots"];
export const PROFILE_COLORS = ["#a78bfa", "#38bdf8", "#3dd68c", "#f5a524", "#ff6b6b", "#f472b6", "#c6f432"];

const readJson = (file, fallback) => {
  try {
    return JSON.parse(readFileSync(file, "utf8"));
  } catch {
    return fallback;
  }
};
const writeAtomic = (file, value) => {
  mkdirSync(CONFIG_DIR, { recursive: true });
  const temporary = `${file}.${process.pid}.tmp`;
  writeFileSync(temporary, `${JSON.stringify(value, null, 2)}\n`);
  renameSync(temporary, file);
};

const MAIN = { id: "principal", name: "Principal", color: PROFILE_COLORS[0], account: "main", configDir: null, workspaceIds: null, description: "La cuenta que ya usa Claude Code" };
const readStore = () => {
  const store = readJson(PROFILES_FILE, null) ?? { activeId: MAIN.id, profiles: [] };
  // "Principal" always exists and always comes first.
  const profiles = [{ ...MAIN, ...(store.profiles.find((profile) => profile.id === MAIN.id) ?? {}), id: MAIN.id, account: "main", configDir: null }, ...store.profiles.filter((profile) => profile.id !== MAIN.id)];
  return { activeId: profiles.some((profile) => profile.id === store.activeId) ? store.activeId : MAIN.id, profiles };
};
const writeStore = (store) => writeAtomic(PROFILES_FILE, store);

// Who is logged in, from the profile's own .claude.json (display data only; credentials are never read).
const accountOf = (profile) => {
  const file = profile.configDir ? join(profile.configDir, ".claude.json") : join(homedir(), ".claude.json");
  const account = readJson(file, {})?.oauthAccount;
  return account?.emailAddress ? { email: account.emailAddress, name: account.displayName || account.fullName || "", organization: account.organizationName || "", plan: account.billingType || "" } : null;
};
// Una foto que ya no está en disco no se anuncia: el avatar vuelve a la inicial en vez de mostrar una imagen rota.
const withPhotoOnDisk = (profile) => {
  if (!profile.photo || existsSync(join(PHOTOS_DIR, profile.photo))) return profile;
  const { photo: _missing, ...rest } = profile;
  return rest;
};
const withAccount = (profile) => ({ ...withPhotoOnDisk(profile), signedIn: accountOf(profile), loginCommand: profile.configDir ? `CLAUDE_CONFIG_DIR="${profile.configDir}" claude` : null });

export const listProfiles = () => {
  const store = readStore();
  return { activeId: store.activeId, profiles: store.profiles.map(withAccount) };
};
export const activeProfile = () => {
  const store = readStore();
  return store.profiles.find((profile) => profile.id === store.activeId) ?? store.profiles[0];
};
// The env a run needs for the active profile's account.
export const profileEnv = () => {
  const directory = selectedAccountDir() ?? activeProfile()?.configDir;
  return directory ? { CLAUDE_CONFIG_DIR: directory } : {};
};

export const prepareAccountDir = (directory) => {
  mkdirSync(directory, { recursive: true });
  for (const entry of SHARED_ENTRIES) {
    const source = join(MAIN_CLAUDE_DIR, entry);
    const target = join(directory, entry);
    if (!existsSync(source)) continue;
    try {
      lstatSync(target);
      continue;
    } catch {}
    try {
      symlinkSync(source, target);
    } catch {}
  }
};

const clean = (input, current = {}) => {
  const next = { ...current };
  if (input.name !== undefined) next.name = String(input.name).trim().slice(0, 40) || current.name || "Perfil";
  if (input.color !== undefined && /^#[0-9a-f]{6}$/i.test(input.color)) next.color = input.color;
  if (input.description !== undefined) next.description = String(input.description).trim().slice(0, 120);
  if (input.workspaceIds !== undefined) next.workspaceIds = Array.isArray(input.workspaceIds) ? input.workspaceIds.map(String) : null;
  if (input.ownAppearance !== undefined) next.ownAppearance = Boolean(input.ownAppearance);
  return next;
};

export const createProfile = (input) => {
  const store = readStore();
  const id = randomUUID().slice(0, 8);
  const ownAccount = input.account === "new";
  const configDir = ownAccount ? join(ACCOUNTS_DIR, id) : null;
  if (configDir) prepareAccountDir(configDir);
  const profile = clean(input, { id, name: "Perfil", color: PROFILE_COLORS[store.profiles.length % PROFILE_COLORS.length], account: ownAccount ? "own" : "main", configDir, workspaceIds: [], description: "" });
  store.profiles.push(profile);
  writeStore(store);
  return withAccount(profile);
};
export const updateProfile = (id, input) => {
  const store = readStore();
  const index = store.profiles.findIndex((profile) => profile.id === id);
  if (index === -1) throw new Error("Ese perfil no existe");
  store.profiles[index] = clean(input, store.profiles[index]);
  writeStore(store);
  return withAccount(store.profiles[index]);
};
export const deleteProfile = (id) => {
  if (id === MAIN.id) throw new Error("El perfil Principal no se borra");
  const store = readStore();
  store.profiles = store.profiles.filter((profile) => profile.id !== id);
  if (store.activeId === id) store.activeId = MAIN.id;
  // Its login folder stays on disk (it may hold a session you want back); removing it is up to you.
  writeStore(store);
};
export const setActiveProfile = (id) => {
  const store = readStore();
  if (!store.profiles.some((profile) => profile.id === id)) throw new Error("Ese perfil no existe");
  store.activeId = id;
  writeStore(store);
  return listProfiles();
};
// A new workspace joins the active profile (Principal shows them all, so it needs nothing).
export const addWorkspaceToActive = (workspaceId) => {
  const store = readStore();
  const profile = store.profiles.find((candidate) => candidate.id === store.activeId);
  if (!profile || !Array.isArray(profile.workspaceIds) || profile.workspaceIds.includes(workspaceId)) return;
  profile.workspaceIds.push(workspaceId);
  writeStore(store);
};

// A profile with its own account that hasn't logged in yet can't run anything: better a clear message than a failed run.
export const profileReadyError = () => {
  const profile = activeProfile();
  if (profile?.configDir && !accountOf(profile)) return `El perfil «${profile.name}» todavía no inició sesión en Claude. Ábrelo desde tu avatar → Editar este perfil.`;
  return null;
};

// A photo for the avatar (instead of the initial on the profile's color), kept next to profiles.json.
const PHOTOS_DIR = join(CONFIG_DIR, "profile-photos");
const PHOTO_TYPES = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
const PHOTO_MAX_BYTES = 2 * 1024 * 1024;
export const PHOTO_CONTENT_TYPES = { jpg: "image/jpeg", png: "image/png", webp: "image/webp" };

export const profilePhotoPath = (id) => {
  const profile = readStore().profiles.find((candidate) => candidate.id === id);
  if (!profile?.photo || !/^[\w-]+\.(jpg|png|webp)$/.test(profile.photo)) return null;
  const file = join(PHOTOS_DIR, profile.photo);
  return existsSync(file) ? file : null;
};

export const setProfilePhoto = (id, dataUrl) => {
  const store = readStore();
  const index = store.profiles.findIndex((profile) => profile.id === id);
  if (index === -1) throw new Error("Ese perfil no existe");
  const previous = store.profiles[index].photo;
  if (dataUrl) {
    const match = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(String(dataUrl));
    if (!match) throw new Error("La foto tiene que ser JPG, PNG o WebP");
    const bytes = Buffer.from(match[2], "base64");
    if (bytes.length > PHOTO_MAX_BYTES) throw new Error("La foto pesa más de 2 MB");
    mkdirSync(PHOTOS_DIR, { recursive: true });
    const name = `${id}-${Date.now()}.${PHOTO_TYPES[match[1]]}`;
    writeFileSync(join(PHOTOS_DIR, name), bytes);
    store.profiles[index] = { ...store.profiles[index], photo: name };
  } else {
    const { photo: _removed, ...rest } = store.profiles[index];
    store.profiles[index] = rest;
  }
  writeStore(store);
  if (previous && previous !== store.profiles[index].photo) rmSync(join(PHOTOS_DIR, previous), { force: true });
  return withAccount(store.profiles[index]);
};
