import { COMPANION_ISLAND_VIEWPORT_MARGIN_PX } from "~web/constants";

// The island keeps its size on a wide screen; on a narrow one it never goes past the screen minus a margin per side.
export const fitIslandWidth = (widthPx: number, viewportWidthPx: number) =>
  viewportWidthPx > 0 ? Math.min(widthPx, viewportWidthPx - COMPANION_ISLAND_VIEWPORT_MARGIN_PX * 2) : widthPx;
