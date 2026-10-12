import { useEffect, useState } from "react";
import { api } from "@/api";
import { useTauriEvent } from "@/hooks/use-tauri-event";
import type { Settings } from "@/types";

export const useSettings = () => {
  const [settings, setSettings] = useState<Settings | null>(null);
  useEffect(() => {
    void api.getSettings().then(setSettings);
  }, []);
  useTauriEvent<Settings>("settings", setSettings);
  const updateSettings = (changes: Partial<Settings>) => {
    if (!settings) return;
    const nextSettings = { ...settings, ...changes };
    setSettings(nextSettings);
    void api.setSettings(nextSettings);
  };
  return { settings, updateSettings };
};
