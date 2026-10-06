import { STATE_PALETTES_STORAGE_KEY } from "../states-constants";
import type { SavedPalette } from "../states-types";
import { readStoredList, writeStoredList } from "./read-stored-list";
import { textMap } from "./text-map";

const toPalette = (value: unknown): SavedPalette | null => {
  if (!value || typeof value !== "object") return null;
  const entries = Object.fromEntries(Object.entries(value));
  if (!entries.colors || typeof entries.colors !== "object") return null;
  return { id: String(entries.id ?? ""), name: String(entries.name ?? ""), colors: textMap(Object.fromEntries(Object.entries(entries.colors))) };
};

export const savedPalettes = () => readStoredList(STATE_PALETTES_STORAGE_KEY).flatMap((value) => toPalette(value) ?? []);

export const storePalettes = (list: SavedPalette[]) => writeStoredList(STATE_PALETTES_STORAGE_KEY, list);
