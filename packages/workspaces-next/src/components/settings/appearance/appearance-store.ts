import { create } from "zustand";
import { refreshLoaderAppearance } from "@/components/loaders";
import { readStoredText } from "@/utils/read-stored-text";
import { savePref } from "@/utils/save-pref";
import { ACCENT_STORAGE_KEY, APPEARANCE_DEFAULTS, APPEARANCE_STORAGE_KEY, DEFAULT_ACCENT, DEFAULT_THEME, THEME_STORAGE_KEY } from "./appearance-constants";
import { applyAppearanceKey } from "./utils/apply-appearance-key";
import { applyTheme } from "./utils/apply-theme";
import { resolveScheme } from "./utils/resolve-scheme";
import { readStoredAppearance } from "./utils/read-stored-appearance";
import { syncSidebarPrefs } from "./utils/sync-sidebar-prefs";

export type AppearanceKey = keyof typeof APPEARANCE_DEFAULTS;
export interface AppearanceChanges extends Partial<Record<AppearanceKey, string | number>> {}

interface AppearanceState {
  values: Record<string, string | number>;
  theme: string;
  accent: string;
  setAppearance: (changes: AppearanceChanges) => void;
  setTheme: (theme: string) => void;
  setAccent: (accent: string) => void;
  reload: () => void;
}

const DEFAULT_ENTRIES: [string, string | number][] = Object.entries(APPEARANCE_DEFAULTS);
const DEFAULTS: Record<string, string | number> = Object.fromEntries(DEFAULT_ENTRIES);

const currentAppearance = () => ({ ...DEFAULTS, ...readStoredAppearance() });

export const useAppearanceStore = create<AppearanceState>((set) => ({
  values: currentAppearance(),
  // A theme you made paints as palette "custom": its id ("custom-…") is the stored one, so its card shows as on.
  theme:
    (document.documentElement.dataset.palette === "custom" ? readStoredText(THEME_STORAGE_KEY) : document.documentElement.dataset.palette) ||
    document.documentElement.dataset.theme ||
    readStoredText(THEME_STORAGE_KEY) ||
    DEFAULT_THEME,
  accent: document.documentElement.dataset.accent || readStoredText(ACCENT_STORAGE_KEY) || DEFAULT_ACCENT,
  // Merges over what is stored right now, so keys other sections wrote in the meantime survive; like the legacy, only
  // what differs from the defaults is saved.
  setAppearance: (changes) => {
    const changed = Object.entries(changes).filter((entry): entry is [string, string | number] => typeof entry[1] === "string" || typeof entry[1] === "number");
    const values = { ...currentAppearance(), ...Object.fromEntries(changed) };
    for (const [key, value] of changed) applyAppearanceKey(key, value);
    const text = JSON.stringify(Object.fromEntries(Object.entries(values).filter(([key, value]) => value !== DEFAULTS[key])));
    try {
      localStorage.setItem(APPEARANCE_STORAGE_KEY, text);
    } catch {}
    set({ values });
    refreshLoaderAppearance();
    syncSidebarPrefs(values);
  },
  setTheme: (theme) => {
    applyTheme(theme);
    savePref(THEME_STORAGE_KEY, theme);
    set({ theme });
  },
  setAccent: (accent) => {
    document.documentElement.dataset.accent = accent;
    savePref(ACCENT_STORAGE_KEY, accent);
    set({ accent });
  },
  reload: () => set({ values: currentAppearance() }),
}));

// Another tab, or another section that writes the same object, changed it: show what is stored now.
window.addEventListener("storage", (event) => {
  if (event.key === null || event.key === APPEARANCE_STORAGE_KEY) useAppearanceStore.getState().reload();
});
// "Sistema" follows the OS while the app is open, not just at load.
matchMedia("(prefers-color-scheme: light)").addEventListener("change", () => {
  if (useAppearanceStore.getState().values.scheme === "system") document.documentElement.dataset.scheme = resolveScheme("system");
});
document.addEventListener("lens-states-applied", () => useAppearanceStore.getState().reload());

export const appearanceText = (values: Record<string, string | number>, key: AppearanceKey) => String(values[key] ?? APPEARANCE_DEFAULTS[key]);

export const appearanceNumber = (values: Record<string, string | number>, key: AppearanceKey) => {
  const value = Number(values[key] ?? APPEARANCE_DEFAULTS[key]);
  return Number.isFinite(value) ? value : Number(APPEARANCE_DEFAULTS[key]);
};

export const isAppearanceDefault = (values: Record<string, string | number>, key: AppearanceKey) => values[key] === APPEARANCE_DEFAULTS[key];
