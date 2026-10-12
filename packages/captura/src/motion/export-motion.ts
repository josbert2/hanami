import { applyPalette, GIFEncoder, quantize } from "gifenc";
import { ALL_FORMATS, BufferTarget, CanvasSink, CanvasSource, Input, Mp4OutputFormat, Output, QUALITY_HIGH, UrlSource } from "mediabunny";
import { GIF_MAX_COLORS, GIF_MAX_SIDE_PX, VIDEO_KEY_FRAME_INTERVAL_S } from "@/constants";
import { computeLayout } from "@/editor/compute-layout";
import { drawMotionFrame } from "@/motion/draw-motion-frame";
import { outputDuration, outputToSource } from "@/motion/timeline-math";
import { zoomStateAt } from "@/motion/zoom-state-at";
import type { CursorEvent, EditorAssets, MotionDocument, MotionExportOptions } from "@/types";

interface MotionRenderRequest {
  document: MotionDocument;
  videoUrl: string;
  videoWidth: number;
  videoHeight: number;
  cursorEvents: CursorEvent[];
  images: EditorAssets["images"];
  noise: HTMLCanvasElement;
  options: MotionExportOptions;
  signal: AbortSignal;
  onProgress: (progress: number) => void;
}

const even = (value: number) => Math.max(2, Math.floor(value / 2) * 2);

export class ExportCancelledError extends Error {}

// Every output frame asks the decoder for the source frame under it (frame-accurate, unlike seeking a <video>), draws
// it like the preview does, and hands the canvas to the encoder (MP4) or the GIF writer.
export const renderMotion = async (request: MotionRenderRequest) => {
  const { document, videoWidth, videoHeight, cursorEvents, options } = request;
  const layout = computeLayout(document.appearance, videoWidth, videoHeight);
  const shortSide = Math.min(layout.canvasWidth, layout.canvasHeight);
  const longSide = Math.max(layout.canvasWidth, layout.canvasHeight);
  const targetScale = options.format === "gif" ? Math.min(1, GIF_MAX_SIDE_PX / longSide) : Math.min(1, options.resolution / shortSide);
  const outputWidth = even(layout.canvasWidth * targetScale);
  const outputHeight = even(layout.canvasHeight * targetScale);

  const outputCanvas = window.document.createElement("canvas");
  outputCanvas.width = outputWidth;
  outputCanvas.height = outputHeight;
  const context = outputCanvas.getContext("2d", { willReadFrequently: options.format === "gif" });
  if (!context) throw new Error("No se pudo preparar el video");
  const frameCanvas = window.document.createElement("canvas");
  frameCanvas.width = videoWidth;
  frameCanvas.height = videoHeight;
  const assets = { oriented: frameCanvas, images: request.images, noise: request.noise };

  const durationMs = outputDuration(document.segments);
  const frameCount = Math.max(1, Math.round((durationMs / 1000) * options.frameRate));
  const sourceTimes = Array.from({ length: frameCount }, (_, frameIndex) => outputToSource(document.segments, (frameIndex * 1000) / options.frameRate).sourceMs);

  const input = new Input({ source: new UrlSource(request.videoUrl), formats: ALL_FORMATS });
  const track = await input.getPrimaryVideoTrack();
  if (!track) throw new Error("La grabación no tiene video");
  const sink = new CanvasSink(track, { poolSize: 2 });

  const isGif = options.format === "gif";
  const gif = isGif ? GIFEncoder() : null;
  const target = new BufferTarget();
  const output = isGif ? null : new Output({ format: new Mp4OutputFormat(), target });
  const videoSource = output ? new CanvasSource(outputCanvas, { codec: "avc", bitrate: QUALITY_HIGH, keyFrameInterval: VIDEO_KEY_FRAME_INTERVAL_S }) : null;
  if (output && videoSource) {
    output.addVideoTrack(videoSource, { frameRate: options.frameRate });
    await output.start();
  }

  let frameIndex = 0;
  for await (const wrapped of sink.canvasesAtTimestamps(sourceTimes.map((sourceMs) => sourceMs / 1000))) {
    if (request.signal.aborted) {
      await output?.cancel();
      throw new ExportCancelledError();
    }
    if (wrapped) {
      context.setTransform(targetScale, 0, 0, targetScale, 0, 0);
      const zoom = zoomStateAt(document.zooms, cursorEvents, sourceTimes[frameIndex], videoWidth, videoHeight);
      drawMotionFrame(context, wrapped.canvas, zoom, document.appearance, layout, assets);
    }
    if (videoSource) {
      await videoSource.add(frameIndex / options.frameRate, 1 / options.frameRate);
    } else if (gif) {
      const pixels = context.getImageData(0, 0, outputWidth, outputHeight).data;
      const palette = quantize(pixels, GIF_MAX_COLORS);
      gif.writeFrame(applyPalette(pixels, palette), outputWidth, outputHeight, { palette, delay: 1000 / options.frameRate });
    }
    frameIndex++;
    request.onProgress(frameIndex / frameCount);
  }

  if (gif) {
    gif.finish();
    return { bytes: gif.bytes(), width: outputWidth, height: outputHeight, durationMs };
  }
  await output?.finalize();
  if (!target.buffer) throw new Error("No se pudo generar el video");
  return { bytes: new Uint8Array(target.buffer), width: outputWidth, height: outputHeight, durationMs };
};

export const audioClipsFor = (document: MotionDocument) => {
  if (document.isMuted) return [];
  let outputStartMs = 0;
  return document.segments.flatMap((segment) => {
    const clipStart = outputStartMs;
    outputStartMs += (segment.sourceEndMs - segment.sourceStartMs) / segment.speed;
    if (segment.speed !== 1) return [];
    return [{ sourceStartMs: Math.round(segment.sourceStartMs), sourceEndMs: Math.round(segment.sourceEndMs), outputStartMs: Math.round(clipStart) }];
  });
};
