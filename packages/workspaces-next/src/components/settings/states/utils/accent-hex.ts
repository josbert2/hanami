import { FALLBACK_ACCENT, HEX_COLOR } from "../states-constants";

export const accentHex = () => {
  const value = getComputedStyle(document.documentElement).getPropertyValue("--accent").trim();
  return HEX_COLOR.test(value) ? value : FALLBACK_ACCENT;
};
