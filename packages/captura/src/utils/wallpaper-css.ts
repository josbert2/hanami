import type { WallpaperPreset } from "@/types";

export const wallpaperCss = (preset: WallpaperPreset) =>
  [...preset.blobs.map((blob) => `radial-gradient(circle at ${blob.x * 100}% ${blob.y * 100}%, ${blob.color} 0%, transparent ${blob.radius * 100}%)`), preset.base].join(", ");
