import { useSyncExternalStore } from "react";
import { APPEARANCE_STORAGE_KEY, BASE_LOADER_COLORS, DEFAULT_LOADER_COLOR_ID, DEFAULT_LOADER_ID, type LoaderColor } from "./loader-constants";

export interface LoaderAppearance {
  loader: string;
  loaderColor: string;
  stateLoaders: Record<string, string>;
}

const listeners = new Set<() => void>();
let cachedText: string | null = null;
let cached: LoaderAppearance = { loader: DEFAULT_LOADER_ID, loaderColor: DEFAULT_LOADER_COLOR_ID, stateLoaders: {} };

const parseObject = (text: unknown): Record<string, unknown> => {
  try {
    const value: unknown = typeof text === "string" ? JSON.parse(text || "{}") : text;
    return value && typeof value === "object" && !Array.isArray(value) ? Object.fromEntries(Object.entries(value)) : {};
  } catch {
    return {};
  }
};

const readText = () => {
  try {
    return localStorage.getItem(APPEARANCE_STORAGE_KEY);
  } catch {
    return null;
  }
};

const snapshot = () => {
  const text = readText();
  if (text === cachedText) return cached;
  cachedText = text;
  const stored = parseObject(text);
  const stateLoaders = Object.fromEntries(Object.entries(parseObject(stored.stateLoaders)).filter((entry): entry is [string, string] => typeof entry[1] === "string"));
  cached = {
    loader: typeof stored.loader === "string" ? stored.loader : DEFAULT_LOADER_ID,
    loaderColor: typeof stored.loaderColor === "string" ? stored.loaderColor : DEFAULT_LOADER_COLOR_ID,
    stateLoaders,
  };
  return cached;
};

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => (event.key === null || event.key === APPEARANCE_STORAGE_KEY) && listener();
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
};

// Same-tab writes to lens-ws-appearance don't fire "storage"; whoever saves the appearance calls this.
export const refreshLoaderAppearance = () => {
  for (const listener of listeners) listener();
};

export const useLoaderAppearance = () => useSyncExternalStore(subscribe, snapshot);

export const isCssLoader = (loaderId: string) => loaderId.startsWith("px-") || loaderId.startsWith("pro-");

export const loaderColorOf = (colorId: string): LoaderColor => {
  const gradients = (window.LensDotMatrix?.colors ?? []).filter((color) => color.id.startsWith("grad-"));
  return [...BASE_LOADER_COLORS, ...gradients].find((color) => color.id === colorId) ?? BASE_LOADER_COLORS[0] ?? { id: DEFAULT_LOADER_COLOR_ID, swatch: "#a5b4fc" };
};
