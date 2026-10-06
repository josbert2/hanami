import { THEME_PALETTES } from "../appearance-constants";

// Palettes are Grafito with other greys: the theme stays "grafito" and data-palette swaps the tokens.
export const applyTheme = (theme: string) => {
  const root = document.documentElement;
  const isPalette = THEME_PALETTES.includes(theme);
  root.dataset.theme = isPalette ? "grafito" : theme;
  if (isPalette) root.dataset.palette = theme;
  else delete root.dataset.palette;
};
