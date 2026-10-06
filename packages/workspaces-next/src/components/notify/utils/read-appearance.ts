import { readStoredJson } from "@/utils/read-stored-json";
import { APPEARANCE_KEY } from "../notify-constants";

// Read on use, like the legacy's live `appearance` object: Ajustes writes the same key, so a change applies at once.
export const readAppearance = (): Record<string, unknown> => {
  const stored = readStoredJson<unknown>(APPEARANCE_KEY, {});
  return typeof stored === "object" && stored !== null ? { ...stored } : {};
};

export const appearanceText = (key: string, fallback: string) => {
  const value = readAppearance()[key];
  return typeof value === "string" ? value : fallback;
};

export const appearanceNumber = (key: string, fallback: number) => {
  const value = Number(readAppearance()[key] ?? fallback);
  return Number.isFinite(value) ? value : fallback;
};
