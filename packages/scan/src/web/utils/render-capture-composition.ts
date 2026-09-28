export type CaptureTool = "flecha" | "rectangulo" | "elipse" | "resaltar" | "texto" | "desenfocar";

export type CaptureFrame = "ninguno" | "navegador" | "borde";

export interface CaptureShape {
  tool: CaptureTool;
  color: string;
  startX: number;
  startY: number;
  endX: number;
  endY: number;
  text?: string;
}

export interface CaptureBackground {
  id: string;
  label: string;
  fill: string | null;
  stops?: Array<string>;
}

export interface CaptureStyle {
  background: CaptureBackground;
  paddingPercent: number;
  cornerRadiusPx: number;
  shadowStrength: number;
  frame: CaptureFrame;
  watermark: string;
}

export interface CompositionLayout {
  width: number;
  height: number;
  padding: number;
  barHeight: number;
  imageX: number;
  imageY: number;
  imageWidth: number;
  imageHeight: number;
  unit: number;
}

export const CAPTURE_BACKGROUNDS: Array<CaptureBackground> = [
  { id: "ninguno", label: "Sin fondo", fill: null },
  { id: "violeta", label: "Violeta", fill: "gradient", stops: ["#8e61e3", "#3b1f7a"] },
  { id: "noche", label: "Noche", fill: "gradient", stops: ["#1f2937", "#030712"] },
  { id: "aurora", label: "Aurora", fill: "gradient", stops: ["#22d3ee", "#6366f1", "#a855f7"] },
  { id: "atardecer", label: "Atardecer", fill: "gradient", stops: ["#f97316", "#db2777"] },
  { id: "menta", label: "Menta", fill: "gradient", stops: ["#34d399", "#0e7490"] },
  { id: "papel", label: "Papel", fill: "#f4f1ea" },
  { id: "carbon", label: "Carbón", fill: "#111111" },
];

const BROWSER_BAR_RATIO = 0.034;
const BROWSER_BAR_MIN_PX = 28;
const BROWSER_DOT_COLORS = ["#ff5f57", "#febc2e", "#28c840"];
const UNIT_DIVISOR = 400;
const ARROW_HEAD_RATIO = 4.5;
const HIGHLIGHT_ALPHA = 0.32;
const BLUR_RADIUS_UNITS = 3.5;
const TEXT_SIZE_UNITS = 7;
const WATERMARK_SIZE_UNITS = 4.5;

export const readCompositionLayout = (
  sourceWidth: number,
  sourceHeight: number,
  captureStyle: CaptureStyle,
): CompositionLayout => {
  const unit = Math.max(1, Math.max(sourceWidth, sourceHeight) / UNIT_DIVISOR);
  const hasBackground = captureStyle.background.fill !== null;
  const padding = hasBackground ? Math.round((sourceWidth * captureStyle.paddingPercent) / 100) : 0;
  const barHeight =
    captureStyle.frame === "navegador"
      ? Math.max(BROWSER_BAR_MIN_PX, Math.round(sourceWidth * BROWSER_BAR_RATIO))
      : 0;
  return {
    width: sourceWidth + padding * 2,
    height: sourceHeight + barHeight + padding * 2,
    padding,
    barHeight,
    imageX: padding,
    imageY: padding + barHeight,
    imageWidth: sourceWidth,
    imageHeight: sourceHeight,
    unit,
  };
};

const traceRoundedRect = (
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
) => {
  const safeRadius = Math.min(radius, width / 2, height / 2);
  context.beginPath();
  context.roundRect(x, y, width, height, safeRadius);
};

const paintBackground = (context: CanvasRenderingContext2D, layout: CompositionLayout, background: CaptureBackground) => {
  if (!background.fill) return;
  const gradientStops = background.stops;
  if (background.fill === "gradient" && gradientStops) {
    const gradient = context.createLinearGradient(0, 0, layout.width, layout.height);
    gradientStops.forEach((stopColor, stopIndex) =>
      gradient.addColorStop(stopIndex / Math.max(1, gradientStops.length - 1), stopColor),
    );
    context.fillStyle = gradient;
  } else {
    context.fillStyle = background.fill;
  }
  context.fillRect(0, 0, layout.width, layout.height);
};

const normalizeBox = (shape: CaptureShape) => ({
  x: Math.min(shape.startX, shape.endX),
  y: Math.min(shape.startY, shape.endY),
  width: Math.abs(shape.endX - shape.startX),
  height: Math.abs(shape.endY - shape.startY),
});

const paintShape = (
  context: CanvasRenderingContext2D,
  shape: CaptureShape,
  source: CanvasImageSource,
  layout: CompositionLayout,
) => {
  const lineWidth = Math.max(2, layout.unit * 1.2);
  const box = normalizeBox(shape);
  const originX = layout.imageX;
  const originY = layout.imageY;
  context.save();
  context.strokeStyle = shape.color;
  context.fillStyle = shape.color;
  context.lineWidth = lineWidth;
  context.lineCap = "round";
  context.lineJoin = "round";
  if (shape.tool === "rectangulo") {
    traceRoundedRect(context, originX + box.x, originY + box.y, box.width, box.height, layout.unit * 2);
    context.stroke();
  } else if (shape.tool === "elipse") {
    context.beginPath();
    context.ellipse(
      originX + box.x + box.width / 2,
      originY + box.y + box.height / 2,
      box.width / 2,
      box.height / 2,
      0,
      0,
      Math.PI * 2,
    );
    context.stroke();
  } else if (shape.tool === "resaltar") {
    context.globalAlpha = HIGHLIGHT_ALPHA;
    traceRoundedRect(context, originX + box.x, originY + box.y, box.width, box.height, layout.unit);
    context.fill();
  } else if (shape.tool === "desenfocar") {
    context.beginPath();
    context.rect(originX + box.x, originY + box.y, box.width, box.height);
    context.clip();
    context.filter = `blur(${layout.unit * BLUR_RADIUS_UNITS}px)`;
    context.drawImage(source, originX, originY, layout.imageWidth, layout.imageHeight);
  } else if (shape.tool === "flecha") {
    const startX = originX + shape.startX;
    const startY = originY + shape.startY;
    const endX = originX + shape.endX;
    const endY = originY + shape.endY;
    const angle = Math.atan2(endY - startY, endX - startX);
    const headLength = lineWidth * ARROW_HEAD_RATIO;
    context.beginPath();
    context.moveTo(startX, startY);
    context.lineTo(endX - Math.cos(angle) * headLength * 0.6, endY - Math.sin(angle) * headLength * 0.6);
    context.stroke();
    context.beginPath();
    context.moveTo(endX, endY);
    context.lineTo(endX - headLength * Math.cos(angle - Math.PI / 7), endY - headLength * Math.sin(angle - Math.PI / 7));
    context.lineTo(endX - headLength * Math.cos(angle + Math.PI / 7), endY - headLength * Math.sin(angle + Math.PI / 7));
    context.closePath();
    context.fill();
  } else if (shape.tool === "texto" && shape.text) {
    const fontSize = layout.unit * TEXT_SIZE_UNITS;
    context.font = `600 ${fontSize}px ui-sans-serif, system-ui, sans-serif`;
    context.textBaseline = "top";
    const textWidth = context.measureText(shape.text).width;
    const paddingX = fontSize * 0.45;
    const paddingY = fontSize * 0.28;
    context.fillStyle = shape.color;
    traceRoundedRect(
      context,
      originX + shape.startX - paddingX,
      originY + shape.startY - paddingY,
      textWidth + paddingX * 2,
      fontSize * 1.2 + paddingY * 2,
      fontSize * 0.35,
    );
    context.fill();
    context.fillStyle = "#ffffff";
    context.fillText(shape.text, originX + shape.startX, originY + shape.startY);
  }
  context.restore();
};

const paintBrowserBar = (context: CanvasRenderingContext2D, layout: CompositionLayout) => {
  const barY = layout.padding;
  context.fillStyle = "#1e1e1e";
  context.fillRect(layout.imageX, barY, layout.imageWidth, layout.barHeight);
  const dotRadius = layout.barHeight * 0.14;
  BROWSER_DOT_COLORS.forEach((dotColor, dotIndex) => {
    context.beginPath();
    context.fillStyle = dotColor;
    context.arc(
      layout.imageX + layout.barHeight * 0.5 + dotIndex * dotRadius * 3.2,
      barY + layout.barHeight / 2,
      dotRadius,
      0,
      Math.PI * 2,
    );
    context.fill();
  });
};

export const renderCaptureComposition = (
  targetCanvas: HTMLCanvasElement,
  source: HTMLCanvasElement,
  captureStyle: CaptureStyle,
  shapes: Array<CaptureShape>,
) => {
  const layout = readCompositionLayout(source.width, source.height, captureStyle);
  targetCanvas.width = layout.width;
  targetCanvas.height = layout.height;
  const context = targetCanvas.getContext("2d");
  if (!context) return layout;
  context.clearRect(0, 0, layout.width, layout.height);
  paintBackground(context, layout, captureStyle.background);

  const frameX = layout.padding;
  const frameY = layout.padding;
  const frameWidth = layout.imageWidth;
  const frameHeight = layout.barHeight + layout.imageHeight;
  const cornerRadius = captureStyle.cornerRadiusPx * layout.unit * 0.5;

  if (captureStyle.shadowStrength > 0 && captureStyle.background.fill) {
    context.save();
    context.shadowColor = `rgba(0, 0, 0, ${Math.min(0.6, captureStyle.shadowStrength / 160)})`;
    context.shadowBlur = captureStyle.shadowStrength * layout.unit * 0.6;
    context.shadowOffsetY = captureStyle.shadowStrength * layout.unit * 0.12;
    context.fillStyle = "#000";
    traceRoundedRect(context, frameX, frameY, frameWidth, frameHeight, cornerRadius);
    context.fill();
    context.restore();
  }

  context.save();
  traceRoundedRect(context, frameX, frameY, frameWidth, frameHeight, cornerRadius);
  context.clip();
  if (captureStyle.frame === "navegador") paintBrowserBar(context, layout);
  context.drawImage(source, layout.imageX, layout.imageY, layout.imageWidth, layout.imageHeight);
  for (const shape of shapes) paintShape(context, shape, source, layout);
  context.restore();

  if (captureStyle.frame === "borde") {
    context.save();
    context.strokeStyle = "rgba(255, 255, 255, 0.18)";
    context.lineWidth = Math.max(1, layout.unit * 0.5);
    traceRoundedRect(context, frameX, frameY, frameWidth, frameHeight, cornerRadius);
    context.stroke();
    context.restore();
  }

  if (captureStyle.watermark.trim()) {
    const fontSize = layout.unit * WATERMARK_SIZE_UNITS;
    context.save();
    context.font = `600 ${fontSize}px ui-sans-serif, system-ui, sans-serif`;
    context.textAlign = "right";
    context.textBaseline = "bottom";
    context.fillStyle = captureStyle.background.fill && captureStyle.background.id !== "papel" ? "rgba(255, 255, 255, 0.7)" : "rgba(0, 0, 0, 0.45)";
    const margin = Math.max(fontSize, (layout.width - layout.imageWidth) / 4);
    context.fillText(captureStyle.watermark.trim(), layout.width - margin, layout.height - margin * 0.6);
    context.restore();
  }
  return layout;
};
