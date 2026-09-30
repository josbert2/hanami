import { signal } from "@preact/signals";
import { domToCanvas } from "modern-screenshot";
import {
  AGENTATION_CAPTURE_MAX_PIXELS,
  AGENTATION_CAPTURE_MAX_WIDTH_PX,
  AGENTATION_CAPTURE_MIN_SCALE,
} from "~web/constants";
import { readPageBackground } from "./capture-element";

export type CaptureKind = "elemento" | "area" | "visible" | "pagina";

export interface CaptureImage {
  kind: CaptureKind;
  canvas: HTMLCanvasElement;
  pageUrl: string;
}

export interface CaptureArea {
  left: number;
  top: number;
  width: number;
  height: number;
}

export const signalCapturePicker = /* @__PURE__ */ signal<"elemento" | "area" | null>(null);
export const signalCaptureEditor = /* @__PURE__ */ signal<CaptureImage | null>(null);
export const signalCaptureStatus = /* @__PURE__ */ signal<string | null>(null);

export const CAPTURE_OVERLAY_SELECTOR =
  "#react-scan-root, [data-agentation-portal], [data-feedback-toolbar], #agentation-root";

const skipOverlays = (node: Node) => !(node instanceof Element && node.matches(CAPTURE_OVERLAY_SELECTOR));

const readCaptureScale = (width: number, height: number) =>
  Math.min(
    Math.max(window.devicePixelRatio, AGENTATION_CAPTURE_MIN_SCALE),
    AGENTATION_CAPTURE_MAX_WIDTH_PX / Math.max(width, 1),
    Math.sqrt(AGENTATION_CAPTURE_MAX_PIXELS / Math.max(width * height, 1)),
  );

export const readViewportCaptureScale = () => readCaptureScale(window.innerWidth, window.innerHeight);

export const captureVisibleCanvas = (scale: number) =>
  domToCanvas(document.documentElement, {
    width: window.innerWidth,
    height: window.innerHeight,
    scale,
    filter: skipOverlays,
    backgroundColor: readPageBackground(),
    style: { transform: `translate(${-window.scrollX}px, ${-window.scrollY}px)` },
  });

const cropCanvas = (sourceCanvas: HTMLCanvasElement, area: CaptureArea, scale: number) => {
  const croppedCanvas = document.createElement("canvas");
  croppedCanvas.width = Math.max(1, Math.round(area.width * scale));
  croppedCanvas.height = Math.max(1, Math.round(area.height * scale));
  croppedCanvas
    .getContext("2d")
    ?.drawImage(
      sourceCanvas,
      area.left * scale,
      area.top * scale,
      area.width * scale,
      area.height * scale,
      0,
      0,
      croppedCanvas.width,
      croppedCanvas.height,
    );
  return croppedCanvas;
};

const runCapture = async (kind: CaptureKind, buildCanvas: () => Promise<HTMLCanvasElement>) => {
  signalCaptureStatus.value = "Capturando…";
  try {
    const canvas = await buildCanvas();
    signalCaptureEditor.value = { kind, canvas, pageUrl: window.location.href };
  } catch {
    signalCaptureStatus.value = "No se pudo capturar";
    return;
  }
  signalCaptureStatus.value = null;
};

export const captureElementImage = (element: Element) => {
  const { width, height } = element.getBoundingClientRect();
  return runCapture("elemento", () =>
    domToCanvas(element, {
      scale: readCaptureScale(width, height),
      filter: skipOverlays,
      backgroundColor: readPageBackground(),
    }),
  );
};

export const captureVisibleImage = () =>
  runCapture("visible", () =>
    captureVisibleCanvas(readCaptureScale(window.innerWidth, window.innerHeight)),
  );

export const captureAreaImage = (area: CaptureArea) => {
  const scale = readCaptureScale(area.width, area.height);
  return runCapture("area", async () => cropCanvas(await captureVisibleCanvas(scale), area, scale));
};

export const captureFullPageImage = () => {
  const pageWidth = document.documentElement.scrollWidth;
  const pageHeight = document.documentElement.scrollHeight;
  return runCapture("pagina", () =>
    domToCanvas(document.documentElement, {
      width: pageWidth,
      height: pageHeight,
      scale: readCaptureScale(pageWidth, pageHeight),
      filter: skipOverlays,
      backgroundColor: readPageBackground(),
    }),
  );
};
