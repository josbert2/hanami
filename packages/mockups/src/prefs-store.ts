import { useSyncExternalStore } from "react";
import { api } from "./api";

// The app's preferences live in Workspaces' SQLite (GET/PUT /api/mockups-app/prefs), not in the browser: loaded
// once at start, changes saved together a moment later.
type PrefValue = string | number | boolean | Record<string, unknown> | null;
type Prefs = Record<string, PrefValue>;

const SAVE_DELAY_MS = 400;
const LEGACY_KEY_PREFIXES = ["lens-mockups-board-"];
const LEGACY_KEYS = ["lens-mockups-workspace", "lens-mockups-open", "lens-mockups-view", "lens-mockups-model", "lens-mockups-effort", "lens-mockups-pending"];

let prefs: Prefs = {};
let isLoaded = false;
let pending: Prefs = {};
let saveTimer = 0;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((listener) => listener());

// What used to sit in localStorage moves over once (then it's removed there), so nothing is lost on the switch.
const migrateLocalStorage = (server: Prefs) => {
  const moved: Prefs = {};
  for (const key of LEGACY_KEYS) {
    const raw = localStorage.getItem(key);
    if (raw === null) continue;
    const name = key.replace("lens-mockups-", "");
    if (!(name in server)) {
      try {
        moved[name] = JSON.parse(raw);
      } catch {
        moved[name] = raw;
      }
    }
    localStorage.removeItem(key);
  }
  for (const key of Object.keys(localStorage)) if (LEGACY_KEY_PREFIXES.some((prefix) => key.startsWith(prefix))) localStorage.removeItem(key);
  return moved;
};

export const loadPrefs = async () => {
  try {
    const server = await api<Prefs>("/mockups-app/prefs");
    const moved = migrateLocalStorage(server);
    prefs = { ...server, ...moved };
    if (Object.keys(moved).length) void api("/mockups-app/prefs", { method: "PUT", body: moved });
  } catch {
    prefs = {};
  }
  isLoaded = true;
  emit();
};

export const setPref = (key: string, value: PrefValue) => {
  prefs = { ...prefs, [key]: value };
  pending = { ...pending, [key]: value };
  emit();
  window.clearTimeout(saveTimer);
  saveTimer = window.setTimeout(() => {
    const changes = pending;
    pending = {};
    void api("/mockups-app/prefs", { method: "PUT", body: changes }).catch(() => {});
  }, SAVE_DELAY_MS);
};

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export const usePrefsLoaded = () => useSyncExternalStore(subscribe, () => isLoaded);
export const usePref = <Value extends PrefValue>(key: string, fallback: Value): Value => useSyncExternalStore(subscribe, () => (key in prefs ? (prefs[key] as Value) : fallback));

export const getPref = <Value extends PrefValue>(key: string, fallback: Value): Value => (key in prefs ? (prefs[key] as Value) : fallback);
