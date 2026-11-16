import { PERCENT } from "../appearance-constants";
import { resolveScheme } from "./resolve-scheme";

// Mirrors one appearance value on <html> exactly like the legacy setAppearance (and the pre-paint script): a data-pref-*
// attribute for the CSS, plus the few CSS variables and the resolved scheme.
export const applyAppearanceKey = (key: string, value: string | number) => {
  const root = document.documentElement;
  root.dataset[`pref${key.charAt(0).toUpperCase()}${key.slice(1)}`] = String(value);
  if (key === "contrast") root.style.setProperty("--pref-contrast", String(Number(value) / PERCENT));
  if (key === "glass") root.style.setProperty("--glass-pct", `${value}%`);
  if (key === "glassTint") root.style.setProperty("--glass-tint", `${value}%`);
  if (key === "tabsBarColor") {
    if (value) root.style.setProperty("--tabbar-strip", String(value));
    else root.style.removeProperty("--tabbar-strip");
  }
  if (key === "chatBgOpacity") root.style.setProperty("--chat-bg-opacity", String(Number(value) / PERCENT));
  if (key === "chatBgOverlayStrength") root.style.setProperty("--chat-bg-overlay", String(Number(value) / PERCENT));
  if (key === "panel") root.style.setProperty("--panel-ms", `${value}ms`);
  if (key === "scheme") root.dataset.scheme = resolveScheme(String(value));
};
