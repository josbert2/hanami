import { readStoredJson } from "@/utils/read-stored-json";
import { APPEARANCE_STORAGE_KEY } from "../appearance-constants";

export const readStoredAppearance = (): Record<string, string | number> => {
  const stored = readStoredJson<unknown>(APPEARANCE_STORAGE_KEY, {});
  if (typeof stored !== "object" || stored === null || Array.isArray(stored)) return {};
  return Object.fromEntries(Object.entries(stored).filter((entry): entry is [string, string | number] => typeof entry[1] === "string" || typeof entry[1] === "number"));
};
