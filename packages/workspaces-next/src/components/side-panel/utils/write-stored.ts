import { apiRequest } from "@/api/client";

const PREFS_DEBOUNCE_MS = 1500;
const pendingPrefs = new Map<string, string>();
let prefsTimer = 0;

// A lens-ws-* preference lives in this browser and, a moment after it changes (batched like the legacy does), in the
// server's prefs, which syncs it to the other PCs and the legacy UI.
export const writeStored = (key: string, value: unknown) => {
  const text = typeof value === "string" ? value : JSON.stringify(value);
  try {
    localStorage.setItem(key, text);
  } catch {}
  pendingPrefs.set(key, text);
  window.clearTimeout(prefsTimer);
  prefsTimer = window.setTimeout(() => {
    const body = Object.fromEntries(pendingPrefs);
    pendingPrefs.clear();
    void apiRequest("/prefs", { method: "PUT", body }).catch(() => {});
  }, PREFS_DEBOUNCE_MS);
};
