import { loaderColorOf } from "@/components/loaders/loader-appearance";
import type { LoaderPaint } from "../states-types";

// The swatch of a CSS loader in the studio: the state's own color with "Por estado", else the chosen one.
export const studioLoaderSwatch = (loaderColor: string, stateKey: string) => (loaderColor === "state" ? `var(--state-${stateKey})` : loaderColorOf(loaderColor).swatch);

export const studioLoaderPaint = (loaderColor: string, stateKey: string, fixedColor?: string): LoaderPaint => {
  if (fixedColor) return { color: fixedColor };
  if (loaderColor === "state") return { color: `var(--state-${stateKey || "working"})` };
  const color = loaderColorOf(loaderColor);
  return color.solid ? { color: color.solid } : { colorPreset: color.id };
};
