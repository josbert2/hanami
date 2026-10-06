import { readStoredJson } from "@/utils/read-stored-json";
import { KEYS_STORAGE_KEY } from "../side-panel-constants";

// Ajustes → Atajos keeps overrides in this browser; the default applies when there's none.
export const bindingFor = (actionId: string, defaultBinding: string) => {
  const overrides = readStoredJson<Record<string, string>>(KEYS_STORAGE_KEY, {});
  return overrides[actionId] ?? defaultBinding;
};
