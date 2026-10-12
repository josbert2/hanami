import type { EditorDocument } from "@/types";

export const createDefaultDocument = (): EditorDocument => ({
  version: 1,
  rotation: 0,
  isFlipped: false,
  crop: null,
  annotations: [],
  spotlightOpacity: 0.6,
  background: { kind: "none", color: "#0EA5E9", gradientIndex: 24, gradientColors: ["#0DCBFE", "#4660FF"], wallpaperIndex: 0, image: null, blur: 0, noise: 0 },
  padding: 0,
  border: { radius: 0, thickness: 0, color: "#FFFFFF" },
  shadow: { opacity: 0, blur: 0, position: 0 },
  browser: { frame: "none", url: "", title: "", size: 100 },
  framePresetId: null,
  watermark: { image: null, size: 100, inset: 50, position: 8 },
});
