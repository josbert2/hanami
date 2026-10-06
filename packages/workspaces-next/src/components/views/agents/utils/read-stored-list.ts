import { readStoredJson } from "@/utils/read-stored-json";

export const readStoredList = (key: string): string[] => {
  const stored: unknown = readStoredJson(key, []);
  return Array.isArray(stored)
    ? stored.filter((item): item is string => typeof item === "string")
    : [];
};
