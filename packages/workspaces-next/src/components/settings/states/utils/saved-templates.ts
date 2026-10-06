import { STATE_TEMPLATES_STORAGE_KEY } from "../states-constants";
import type { SavedTemplate } from "../states-types";
import { mochiMap } from "./mochi-map";
import { readStoredList, writeStoredList } from "./read-stored-list";
import { textMap } from "./text-map";

const objectOf = (value: unknown): Record<string, unknown> => (value && typeof value === "object" ? Object.fromEntries(Object.entries(value)) : {});

const toTemplate = (value: unknown): SavedTemplate | null => {
  const entries = objectOf(value);
  if (!entries.settings || typeof entries.settings !== "object") return null;
  const settings = objectOf(entries.settings);
  return {
    id: String(entries.id ?? ""),
    name: String(entries.name ?? ""),
    settings: {
      stateUnify: String(settings.stateUnify ?? "on"),
      statePalette: String(settings.statePalette ?? "custom"),
      stateColors: textMap(objectOf(settings.stateColors)),
      stateLoaders: textMap(objectOf(settings.stateLoaders)),
      stateMochi: mochiMap(objectOf(settings.stateMochi)),
      loader: String(settings.loader ?? ""),
      loaderColor: String(settings.loaderColor ?? ""),
    },
  };
};

export const savedTemplates = () => readStoredList(STATE_TEMPLATES_STORAGE_KEY).flatMap((value) => toTemplate(value) ?? []);

export const storeTemplates = (list: SavedTemplate[]) => writeStoredList(STATE_TEMPLATES_STORAGE_KEY, list);
