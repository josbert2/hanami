import { readStoredText } from "@/utils/read-stored-text";
import { IMPORTED_BACKGROUNDS_STORAGE_KEY, USER_TEMPLATES_STORAGE_KEY } from "../backgrounds-constants";
import type { BackgroundTemplate } from "../backgrounds-templates";

export interface ImportedBackground {
  id: string;
  name: string;
  spec: PremiumShaderSpec;
}

const readList = <Item,>(key: string): Item[] => {
  try {
    const parsed: unknown = JSON.parse(readStoredText(key) || "[]");
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

// Registered as soon as they're read, so whoever mounts them next (the view, the profile transition) finds them.
export const readImported = (): ImportedBackground[] => {
  const list = readList<ImportedBackground>(IMPORTED_BACKGROUNDS_STORAGE_KEY);
  for (const background of list) window.MochiPremium?.register(background.id, background.spec);
  return list;
};

export const readUserTemplates = (): BackgroundTemplate[] => readList<BackgroundTemplate>(USER_TEMPLATES_STORAGE_KEY);
