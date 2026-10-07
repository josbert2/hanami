// Each profile keeps its own look and memory: appearance, Estados, the open workspace, what you've read, the sidebar.
// Every lens-ws-* key in localStorage is read and written under the active profile («lens-ws-@<id>/…»), except the
// shared ones below. Principal uses the plain keys, so the legacy UI and existing preferences stay as they are, and a
// new profile starts from Principal's values until it changes them. Imported first (main.tsx), before any store reads.
const PREFIX = "lens-ws-";
export const ACTIVE_PROFILE_KEY = "lens-ws-active-profile";
const MAIN_PROFILE_ID = "principal";
// Shared by every profile: notes, music/video/water, shortcuts, drafts, panel width and the prefs bookkeeping.
const SHARED = new Set([ACTIVE_PROFILE_KEY, "lens-ws-notes", "lens-ws-notes-done", "lens-ws-notes-seen-v1", "lens-ws-notes-sort", "lens-ws-edgenotes", "lens-ws-music", "lens-ws-video", "lens-ws-water", "lens-ws-keys", "lens-ws-stash", "lens-ws-dev-width"]);
const isBookkeeping = (key: string) => key.startsWith("lens-ws-prefs-") || key.startsWith("lens-ws-native");

type GetItem = Storage["getItem"];
type SetItem = Storage["setItem"];
type RemoveItem = Storage["removeItem"];
const nativeGet: GetItem = Storage.prototype.getItem;
const nativeSet: SetItem = Storage.prototype.setItem;
const nativeRemove: RemoveItem = Storage.prototype.removeItem;

const readActive = () => {
  try {
    return nativeGet.call(localStorage, ACTIVE_PROFILE_KEY) || MAIN_PROFILE_ID;
  } catch {
    return MAIN_PROFILE_ID;
  }
};
const activeProfileId = readActive();

const isScoped = (key: string) => activeProfileId !== MAIN_PROFILE_ID && key.startsWith(PREFIX) && !key.startsWith(`${PREFIX}@`) && !SHARED.has(key) && !isBookkeeping(key);
/** The key actually stored for `key` under the active profile (the same key for Principal and shared keys). */
export const scopeKey = (key: string) => (isScoped(key) ? `${PREFIX}@${activeProfileId}/${key.slice(PREFIX.length)}` : key);

// HACK: Storage's methods live on its prototype and need the real `this`; only localStorage is scoped.
Storage.prototype.getItem = function (this: Storage, key: string) {
  if (this !== localStorage || !isScoped(String(key))) return nativeGet.call(this, key);
  // Not set yet in this profile: inherit Principal's value.
  return nativeGet.call(this, scopeKey(String(key))) ?? nativeGet.call(this, key);
};
Storage.prototype.setItem = function (this: Storage, key: string, value: string) {
  nativeSet.call(this, this === localStorage ? scopeKey(String(key)) : key, value);
};
Storage.prototype.removeItem = function (this: Storage, key: string) {
  nativeRemove.call(this, this === localStorage ? scopeKey(String(key)) : key);
};

/** Switching profile: remember it (shared key) and reload, so every store reads that profile's values. */
export const applyActiveProfile = (id: string, firstWorkspaceId?: string) => {
  if (!id || id === activeProfileId) return;
  try {
    nativeSet.call(localStorage, ACTIVE_PROFILE_KEY, id);
    // The first time in a profile, open one of its own workspaces instead of inheriting Principal's.
    const currentKey = id === MAIN_PROFILE_ID ? "lens-ws-current" : `${PREFIX}@${id}/current`;
    if (firstWorkspaceId && !nativeGet.call(localStorage, currentKey)) nativeSet.call(localStorage, currentKey, firstWorkspaceId);
  } catch {}
  window.location.reload();
};

/** Writes that already carry their final key (another PC's prefs, read-only restores): no scoping. */
export const writeRaw = (key: string, value: string) => {
  try {
    nativeSet.call(localStorage, key, value);
  } catch {}
};
/** Reads a key exactly as stored (another profile's value, or Principal's plain key), without scoping or inheriting. */
export const readRaw = (key: string) => {
  try {
    return nativeGet.call(localStorage, key);
  } catch {
    return null;
  }
};
/** The stored key of `key` for a given profile (Principal keeps the plain keys). */
export const keyForProfile = (key: string, profileId: string) => (profileId === MAIN_PROFILE_ID || !key.startsWith(PREFIX) ? key : `${PREFIX}@${profileId}/${key.slice(PREFIX.length)}`);
export const removeRaw = (key: string) => {
  try {
    nativeRemove.call(localStorage, key);
  } catch {}
};
export const currentProfileId = () => activeProfileId;
