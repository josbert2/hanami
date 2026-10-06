import { apiRequest } from "@/api/client";
import { APPEARANCE_PREF_SYNC_DELAY_MS } from "../appearance-constants";

const pendingPrefs = new Map<string, string>();
let syncTimer = 0;

// Sliders write on every step; like the legacy, the server copy goes up a moment after the last change.
export const schedulePrefSync = (key: string, text: string) => {
  pendingPrefs.set(key, text);
  window.clearTimeout(syncTimer);
  syncTimer = window.setTimeout(() => {
    const body = Object.fromEntries(pendingPrefs);
    pendingPrefs.clear();
    void apiRequest("/prefs", { method: "PUT", body }).catch(() => {});
  }, APPEARANCE_PREF_SYNC_DELAY_MS);
};
