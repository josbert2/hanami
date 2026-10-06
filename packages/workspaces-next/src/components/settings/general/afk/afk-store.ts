import { MOCHI_3D_DEFAULTS, type Mochi3DOptions } from "@legacy-ui/afk-3d.js";
import { create } from "zustand";
import { readStoredJson } from "@/utils/read-stored-json";
import { schedulePrefSync } from "../../appearance/utils/schedule-pref-sync";
import { AFK_STORAGE_KEY, MINUTE_MS } from "./afk-constants";

export interface AfkSettings {
  enabled: boolean;
  minutes: number;
  template: string;
  message: string;
  showRuns: boolean;
  palette: string;
  mochiColor: string;
  three: Mochi3DOptions;
}

interface AfkState {
  settings: AfkSettings;
  isActive: boolean;
  since: number;
  save: (changes: Partial<AfkSettings>) => void;
  saveThree: (changes: Partial<Mochi3DOptions>) => void;
  enter: (isManual?: boolean) => void;
  exit: () => void;
  reload: () => void;
}

const AFK_DEFAULTS: AfkSettings = { enabled: true, minutes: 5, template: "noche", message: "Fui por un café", showRuns: true, palette: "bosque", mochiColor: "", three: { ...MOCHI_3D_DEFAULTS } };

const readAfkSettings = (): AfkSettings => {
  const saved = readStoredJson<Partial<AfkSettings>>(AFK_STORAGE_KEY, {});
  return { ...AFK_DEFAULTS, ...saved, three: { ...MOCHI_3D_DEFAULTS, ...saved.three } };
};

const writeAfkSettings = (settings: AfkSettings) => {
  const text = JSON.stringify(settings);
  try {
    localStorage.setItem(AFK_STORAGE_KEY, text);
  } catch {}
  schedulePrefSync(AFK_STORAGE_KEY, text);
};

let lastActivityAt = Date.now();

export const useAfkStore = create<AfkState>((set, get) => ({
  settings: readAfkSettings(),
  isActive: false,
  since: 0,
  save: (changes) => {
    const settings = { ...get().settings, ...changes };
    writeAfkSettings(settings);
    set({ settings });
  },
  saveThree: (changes) => get().save({ three: { ...get().settings.three, ...changes } }),
  enter: (isManual = false) => {
    if (get().isActive) return;
    set({ isActive: true, since: isManual ? Date.now() : lastActivityAt });
  },
  exit: () => {
    if (!get().isActive) return;
    lastActivityAt = Date.now();
    set({ isActive: false });
  },
  reload: () => set({ settings: readAfkSettings() }),
}));

export const idleForMs = () => Date.now() - lastActivityAt;

export const afkAfterMs = (settings: AfkSettings) => Math.max(1, Number(settings.minutes) || AFK_DEFAULTS.minutes) * MINUTE_MS;

for (const type of ["pointerdown", "keydown", "wheel", "pointermove"]) {
  document.addEventListener(type, () => (lastActivityAt = Date.now()), { passive: true, capture: true });
}
window.addEventListener("storage", (event) => {
  if (event.key === null || event.key === AFK_STORAGE_KEY) useAfkStore.getState().reload();
});
