import type { Rect, WallpaperPreset } from "@/types";

export const drawWallpaper = (context: CanvasRenderingContext2D, preset: WallpaperPreset, area: Rect) => {
  context.fillStyle = preset.base;
  context.fillRect(area.x, area.y, area.width, area.height);
  const reach = Math.max(area.width, area.height);
  for (const blob of preset.blobs) {
    const centerX = area.x + blob.x * area.width;
    const centerY = area.y + blob.y * area.height;
    const gradient = context.createRadialGradient(centerX, centerY, 0, centerX, centerY, blob.radius * reach);
    gradient.addColorStop(0, blob.color);
    gradient.addColorStop(1, `${blob.color}00`);
    context.fillStyle = gradient;
    context.fillRect(area.x, area.y, area.width, area.height);
  }
};
