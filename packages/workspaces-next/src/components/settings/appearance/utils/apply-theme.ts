import { THEME_PALETTES } from "../appearance-constants";
import { isCustomTheme, paintCustomTheme, readCustomThemes } from "./custom-themes";
import { readPluginThemes } from "./plugin-themes";

// Palettes are Grafito with other greys: the theme stays "grafito" and data-palette swaps the tokens. A theme you made
// (custom-themes.ts) is one more palette, "custom", whose tokens come from a <style> it writes; so is one a plugin
// brings (plugin-themes.ts).
export const applyTheme = (theme: string) => {
  const root = document.documentElement;
  const custom = isCustomTheme(theme) ? [...readCustomThemes(), ...readPluginThemes()].find((candidate) => candidate.id === theme) : undefined;
  const isPalette = THEME_PALETTES.includes(theme) || Boolean(custom);
  // A theme you made that is gone (deleted on another PC) falls back to Grafito instead of an unknown data-theme.
  root.dataset.theme = isPalette || isCustomTheme(theme) ? "grafito" : theme;
  paintCustomTheme(custom ?? null);
  if (custom) root.dataset.palette = "custom";
  else if (isPalette) root.dataset.palette = theme;
  else delete root.dataset.palette;
};
