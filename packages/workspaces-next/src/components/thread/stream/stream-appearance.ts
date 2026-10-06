import { readStoredJson } from "@/utils/read-stored-json";
import type { StreamAppearance } from "../thread-types";

const STREAM_DEFAULTS: StreamAppearance = {
  streamMotion: "shimmer",
  streamColor: "workspace",
  streamCustom: "#3b9eff",
  streamSpeed: 20,
  streamSettle: 870,
  streamBlur: "off",
  streamBlurPx: 0,
  streamIntensity: 1,
  streamUnit: "word",
  streamDot: "off",
  minimap: "on",
};

// The live-text settings from Ajustes → Apariencia (same localStorage object as the legacy, synced through /api/prefs).
export const streamAppearance = (): StreamAppearance => {
  const stored = readStoredJson<Partial<Record<keyof StreamAppearance, unknown>>>("lens-ws-appearance", {});
  const textOr = (value: unknown, fallback: string) => (typeof value === "string" && value ? value : fallback);
  const numberOr = (value: unknown, fallback: number) => (Number.isFinite(Number(value)) && value !== "" && value !== null && value !== undefined ? Number(value) : fallback);
  return {
    streamMotion: textOr(stored.streamMotion, STREAM_DEFAULTS.streamMotion),
    streamColor: textOr(stored.streamColor, STREAM_DEFAULTS.streamColor),
    streamCustom: textOr(stored.streamCustom, STREAM_DEFAULTS.streamCustom),
    streamSpeed: numberOr(stored.streamSpeed, STREAM_DEFAULTS.streamSpeed),
    streamSettle: numberOr(stored.streamSettle, STREAM_DEFAULTS.streamSettle),
    streamBlur: textOr(stored.streamBlur, STREAM_DEFAULTS.streamBlur),
    streamBlurPx: numberOr(stored.streamBlurPx, STREAM_DEFAULTS.streamBlurPx),
    streamIntensity: numberOr(stored.streamIntensity, STREAM_DEFAULTS.streamIntensity),
    streamUnit: textOr(stored.streamUnit, STREAM_DEFAULTS.streamUnit),
    streamDot: textOr(stored.streamDot, STREAM_DEFAULTS.streamDot),
    minimap: textOr(stored.minimap, STREAM_DEFAULTS.minimap),
  };
};
