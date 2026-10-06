import type { StreamAppearance } from "../thread-types";

interface StreamColor {
  id: string;
  base?: string;
  stops?: [string, string, string];
}

const STREAM_COLORS: StreamColor[] = [
  { id: "workspace" },
  { id: "custom" },
  { id: "accent", base: "var(--accent, #c6f432)" },
  { id: "reflejo", stops: ["oklch(0.55 0.2 262)", "oklch(0.95 0.05 230)", "oklch(0.72 0.17 245)"] },
  { id: "aurora", stops: ["oklch(0.78 0.13 250)", "oklch(0.72 0.16 295)", "oklch(0.76 0.12 350)"] },
  { id: "oceano", stops: ["oklch(0.5 0.16 255)", "oklch(0.7 0.15 235)", "oklch(0.85 0.1 210)"] },
  { id: "brasa", stops: ["#a3434f", "#e0784f", "#f4c27a"] },
  { id: "mono", stops: ["#55575c", "#8a8d93", "#c4c6ca"] },
];
const DEFAULT_STREAM_COLOR = "#3b9eff";

// One color made into the three stops: deep, icy highlight, the color itself.
const stopsFromColor = (color: string): [string, string, string] => [`color-mix(in oklch, ${color} 75%, black)`, `color-mix(in oklch, ${color} 25%, white)`, color];

export const streamStops = (appearance: StreamAppearance, workspaceColor: string | undefined): [string, string, string] => {
  const choice = STREAM_COLORS.find((color) => color.id === appearance.streamColor) ?? { id: "workspace" };
  if (choice.stops) return choice.stops;
  if (choice.id === "custom") return stopsFromColor(appearance.streamCustom);
  return stopsFromColor(choice.base ?? workspaceColor ?? DEFAULT_STREAM_COLOR);
};
