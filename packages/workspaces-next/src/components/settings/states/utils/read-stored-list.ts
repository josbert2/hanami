import { readStoredJson } from "@/utils/read-stored-json";

export const readStoredList = (key: string): unknown[] => {
  const list = readStoredJson<unknown>(key, []);
  return Array.isArray(list) ? list : [];
};

export const writeStoredList = (key: string, list: unknown[]) => {
  try {
    localStorage.setItem(key, JSON.stringify(list));
  } catch {}
};
