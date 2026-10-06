import { useSyncExternalStore } from "react";
import { accentHex } from "./utils/accent-hex";

const subscribe = (listener: () => void) => {
  const observer = new MutationObserver(listener);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-accent", "data-theme", "data-palette", "data-scheme"] });
  return () => observer.disconnect();
};

// Trabajando in Grafito is the theme accent: the preview follows it.
export const useAccentHex = () => useSyncExternalStore(subscribe, accentHex);
