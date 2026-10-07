import { apiRequest } from "@/api/client";
import { PREFS_KEY_PREFIX, PREFS_MIRROR_DELAY_MS, PREFS_RESTORED_FLAG_KEY, PREFS_SENT_FLAG_KEY } from "@/constants";
import { scopeKey, writeRaw } from "./profile-scope";

type SetItem = Storage["setItem"];

const NATIVE_SET_ITEM_KEY = Symbol.for("lens-ws-native-set-item");
const SENT_FLAG_PREFIX = "lens-ws-prefs-sent";
const pendingPrefs = new Map<string, string>();
let flushTimer = 0;

// A hot reload runs this module again: the browser's own setItem is kept on the patched one, so it is never wrapped twice.
const readNativeSetItem = (): SetItem => {
  const stored: unknown = Reflect.get(Storage.prototype.setItem, NATIVE_SET_ITEM_KEY);
  if (typeof stored !== "function") return Storage.prototype.setItem;
  return function (this: Storage, key: string, value: string) {
    Reflect.apply(stored, this, [key, value]);
  };
};
const nativeSetItem = readNativeSetItem();

const isMirroredKey = (key: string) => key.startsWith(PREFS_KEY_PREFIX) && key !== PREFS_RESTORED_FLAG_KEY && !key.startsWith(SENT_FLAG_PREFIX);

const flushPrefs = () => {
  const body = Object.fromEntries(pendingPrefs);
  pendingPrefs.clear();
  void apiRequest("/prefs", { method: "PUT", body }).catch(() => {});
};

const queuePref = (key: string, value: string) => {
  pendingPrefs.set(key, value);
  window.clearTimeout(flushTimer);
  flushTimer = window.setTimeout(flushPrefs, PREFS_MIRROR_DELAY_MS);
};

// What the server sends (another PC's prefs) is written past the mirror, so it never goes back up.
export const writeUnmirrored = (key: string, value: string) => writeRaw(key, value);

const sendEverythingOnce = () => {
  if (localStorage.getItem(PREFS_SENT_FLAG_KEY)) return;
  const all: Record<string, string> = {};
  for (let index = 0; index < localStorage.length; index += 1) {
    const key = localStorage.key(index);
    const value = key === null ? null : localStorage.getItem(key);
    if (key !== null && value !== null && isMirroredKey(key)) all[key] = value;
  }
  void apiRequest("/prefs", { method: "PUT", body: all })
    .then(() => writeUnmirrored(PREFS_SENT_FLAG_KEY, "1"))
    .catch(() => {});
};

// Like the legacy: every lens-ws-* preference written in this browser also goes to the server (MySQL and the other
// PCs), batched a moment after the last change, whichever module wrote it.
export const startPrefsMirror = () => {
  // HACK: Storage's methods live on its prototype and need the real `this`; assigning on localStorage itself would
  // store an item named "setItem".
  const mirroredSetItem = function (this: Storage, key: string, value: string) {
    nativeSetItem.call(this, key, value);
    // The profile scope already stored it under the profile's key: mirror that same key.
    if (this === localStorage && isMirroredKey(String(key))) queuePref(scopeKey(String(key)), String(value));
  };
  Reflect.set(mirroredSetItem, NATIVE_SET_ITEM_KEY, nativeSetItem);
  Storage.prototype.setItem = mirroredSetItem;
  try {
    sendEverythingOnce();
  } catch {}
};
