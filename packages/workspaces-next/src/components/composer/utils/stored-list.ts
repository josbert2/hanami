import { readStoredJson } from "@/utils/read-stored-json";

export const readStoredList = <Item>(key: string): Item[] => {
  const stored = readStoredJson<unknown>(key, []);
  return Array.isArray(stored) ? stored : [];
};

export const writeStoredList = <Item>(key: string, items: Item[]) => {
  try {
    localStorage.setItem(key, JSON.stringify(items));
  } catch {}
};
