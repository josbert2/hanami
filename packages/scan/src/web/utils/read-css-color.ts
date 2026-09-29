import { parseColor, rgbToHex } from "./color";

export const isTransparentColor = (color: string) => (parseColor(color)?.alpha ?? 0) === 0;

export const formatCssColor = (color: string) => {
  const rgba = parseColor(color);
  if (!rgba || rgba.alpha === 0) return "none";
  const hex = rgbToHex(color);
  return rgba.alpha < 1 ? `${hex} · ${Math.round(rgba.alpha * 100)}%` : hex;
};

export const findBackgroundAncestor = (element: Element) => {
  let ancestor = element.parentElement;
  while (ancestor && ancestor !== document.documentElement) {
    const ancestorStyle = getComputedStyle(ancestor);
    if (!isTransparentColor(ancestorStyle.backgroundColor) || ancestorStyle.backgroundImage !== "none") {
      return ancestor;
    }
    ancestor = ancestor.parentElement;
  }
  return null;
};
