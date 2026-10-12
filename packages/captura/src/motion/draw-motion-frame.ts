import { renderComposition } from "@/editor/render-composition";
import type { EditorAssets, EditorDocument, EditorLayout, ZoomState } from "@/types";

// The video frame, zoomed, goes into the frame canvas, which then plays the role of the "image" the static editor's
// composition draws (background, padding, border, shadow, browser frame, watermark).
export const drawMotionFrame = (
  context: CanvasRenderingContext2D,
  source: CanvasImageSource,
  zoom: ZoomState,
  appearance: EditorDocument,
  layout: EditorLayout,
  assets: EditorAssets,
) => {
  const frameCanvas = assets.oriented;
  const frameContext = frameCanvas.getContext("2d");
  if (!frameContext) return;
  const viewWidth = frameCanvas.width / zoom.scale;
  const viewHeight = frameCanvas.height / zoom.scale;
  frameContext.clearRect(0, 0, frameCanvas.width, frameCanvas.height);
  frameContext.drawImage(
    source,
    zoom.center.x - viewWidth / 2,
    zoom.center.y - viewHeight / 2,
    viewWidth,
    viewHeight,
    0,
    0,
    frameCanvas.width,
    frameCanvas.height,
  );
  renderComposition(context, appearance, layout, assets);
};
