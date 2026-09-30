import { signal } from "@preact/signals";

export type DrawTool = "flecha" | "rectangulo" | "circulo" | "lapiz" | "texto";

export interface DrawPoint {
  x: number;
  y: number;
}

export interface DrawShape {
  tool: DrawTool;
  color: string;
  points: Array<DrawPoint>;
  text?: string;
}

export const signalIsDrawing = /* @__PURE__ */ signal(false);

export const startScreenDrawing = () => {
  signalIsDrawing.value = true;
};

export const stopScreenDrawing = () => {
  signalIsDrawing.value = false;
};

const ARROW_HEAD_PX = 16;
const TEXT_FONT = "600 18px ui-sans-serif, system-ui, sans-serif";

const drawArrow = (context: CanvasRenderingContext2D, from: DrawPoint, to: DrawPoint) => {
  const angle = Math.atan2(to.y - from.y, to.x - from.x);
  context.beginPath();
  context.moveTo(from.x, from.y);
  context.lineTo(to.x, to.y);
  context.stroke();
  context.beginPath();
  context.moveTo(to.x, to.y);
  context.lineTo(to.x - ARROW_HEAD_PX * Math.cos(angle - Math.PI / 6), to.y - ARROW_HEAD_PX * Math.sin(angle - Math.PI / 6));
  context.lineTo(to.x - ARROW_HEAD_PX * Math.cos(angle + Math.PI / 6), to.y - ARROW_HEAD_PX * Math.sin(angle + Math.PI / 6));
  context.closePath();
  context.fill();
};

const drawText = (context: CanvasRenderingContext2D, point: DrawPoint, text: string, color: string) => {
  context.font = TEXT_FONT;
  const textWidth = context.measureText(text).width;
  context.fillStyle = "rgba(10, 10, 10, 0.85)";
  context.beginPath();
  context.roundRect(point.x - 6, point.y - 20, textWidth + 12, 28, 6);
  context.fill();
  context.fillStyle = color;
  context.fillText(text, point.x, point.y);
};

// Shapes are stored in CSS pixels; the scale maps them onto a canvas of any resolution.
export const paintShapes = (context: CanvasRenderingContext2D, shapes: Array<DrawShape>, scale: number) => {
  context.save();
  context.scale(scale, scale);
  context.lineCap = "round";
  context.lineJoin = "round";
  context.lineWidth = 4;
  for (const shape of shapes) {
    const [start, end = start] = [shape.points[0], shape.points.at(-1)];
    if (!start) continue;
    context.strokeStyle = shape.color;
    context.fillStyle = shape.color;
    if (shape.tool === "flecha") drawArrow(context, start, end);
    if (shape.tool === "rectangulo") {
      context.beginPath();
      context.roundRect(start.x, start.y, end.x - start.x, end.y - start.y, 6);
      context.stroke();
    }
    if (shape.tool === "circulo") {
      context.beginPath();
      context.ellipse(
        (start.x + end.x) / 2,
        (start.y + end.y) / 2,
        Math.abs(end.x - start.x) / 2,
        Math.abs(end.y - start.y) / 2,
        0,
        0,
        Math.PI * 2,
      );
      context.stroke();
    }
    if (shape.tool === "lapiz") {
      context.beginPath();
      shape.points.forEach((point, pointIndex) => {
        if (pointIndex === 0) context.moveTo(point.x, point.y);
        else context.lineTo(point.x, point.y);
      });
      context.stroke();
    }
    if (shape.tool === "texto" && shape.text) drawText(context, start, shape.text, shape.color);
  }
  context.restore();
};
