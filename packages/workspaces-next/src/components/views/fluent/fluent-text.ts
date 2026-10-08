export interface FluentText {
  content: string;
  font: string;
  // Size and position are shares of the canvas, so the text looks the same in the preview and in a 2048px export.
  sizePercent: number;
  color: string;
  align: "left" | "center" | "right";
  yPercent: number;
  isBold: boolean;
}

export const DEFAULT_FLUENT_TEXT: FluentText = { content: "", font: "Instrument Serif", sizePercent: 8, color: "#ffffff", align: "left", yPercent: 50, isBold: false };

const LINE_HEIGHT = 1.05;
const SIDE_MARGIN = 0.07;

export const drawFluentText = (context: CanvasRenderingContext2D, text: FluentText, width: number, height: number) => {
  if (!text.content.trim()) return;
  const size = (text.sizePercent / 100) * width;
  const lines = text.content.split("\n");
  context.save();
  context.fillStyle = text.color;
  context.font = `${text.isBold ? 700 : 400} ${size}px "${text.font}", sans-serif`;
  context.textAlign = text.align;
  context.textBaseline = "middle";
  const x = text.align === "left" ? width * SIDE_MARGIN : text.align === "right" ? width * (1 - SIDE_MARGIN) : width / 2;
  const top = (text.yPercent / 100) * height - ((lines.length - 1) * size * LINE_HEIGHT) / 2;
  lines.forEach((line, index) => context.fillText(line, x, top + index * size * LINE_HEIGHT));
  context.restore();
};
