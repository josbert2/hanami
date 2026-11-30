import { OVERRIDABLE_TOKENS } from "@/components/settings/appearance/utils/custom-themes";

const HEX_COLOR = /^#[0-9a-f]{6}$/i;
let canvasContext: CanvasRenderingContext2D | null | undefined;

// Any CSS color (the generated ones are oklch) as #rrggbb, which is what <input type="color"> takes.
export const toHex = (value: string): string | null => {
  const color = value.trim();
  if (HEX_COLOR.test(color)) return color.toLowerCase();
  if (!color || !CSS.supports("color", color)) return null;
  canvasContext ??= document.createElement("canvas").getContext("2d", { willReadFrequently: true });
  if (!canvasContext) return null;
  canvasContext.clearRect(0, 0, 1, 1);
  canvasContext.fillStyle = color;
  canvasContext.fillRect(0, 0, 1, 1);
  const [red = 0, green = 0, blue = 0] = canvasContext.getImageData(0, 0, 1, 1).data;
  return `#${[red, green, blue].map((channel) => channel.toString(16).padStart(2, "0")).join("")}`;
};

// What you type in the hex field: «#a1b2c3», «a1b2c3» or «#abc»; null until it is a whole color.
export const parseHex = (text: string): string | null => {
  const digits = text.trim().replace(/^#/, "");
  if (/^[0-9a-f]{3}$/i.test(digits)) return `#${[...digits].map((digit) => digit + digit).join("")}`.toLowerCase();
  return /^[0-9a-f]{6}$/i.test(digits) ? `#${digits}`.toLowerCase() : null;
};

// The colors on screen right now (a built-in Grafito palette), so a new theme starts looking like the current one.
// Light mode and other base themes have tokens a dark custom theme can't reuse.
export const readPaintedColors = (): Record<string, string> | null => {
  const root = document.documentElement;
  if (root.dataset.theme !== "grafito" || root.dataset.scheme === "light") return null;
  const style = getComputedStyle(root);
  const entries = OVERRIDABLE_TOKENS.flatMap((name) => {
    const hex = toHex(style.getPropertyValue(name));
    return hex ? [[name, hex] as const] : [];
  });
  return entries.length > 0 ? Object.fromEntries(entries) : null;
};
