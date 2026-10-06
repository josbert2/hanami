import { AVATAR_SIZE, drawFace, outlineOf } from "@legacy-ui/agent-avatar.js";
import { useLayoutEffect, useRef } from "react";
import {
  EDITOR_FACE_CANVAS_PX,
  EDITOR_FACE_SIZE,
  EDITOR_PIXEL_RATIO,
  EDITOR_SHAPE_CANVAS_PX,
  SHAPE_IDLE_FILL,
  SHAPE_SELECTED_FILL,
} from "../agents-constants";

export const FaceCanvas = ({ emotion }: { emotion: string }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const context = canvasRef.current?.getContext("2d");
    if (!context) return;
    context.setTransform(EDITOR_PIXEL_RATIO, 0, 0, EDITOR_PIXEL_RATIO, 0, 0);
    drawFace(context, emotion, EDITOR_FACE_SIZE);
  }, [emotion]);
  return (
    <canvas
      ref={canvasRef}
      width={EDITOR_FACE_CANVAS_PX}
      height={EDITOR_FACE_CANVAS_PX}
      data-ale-face={emotion}
    />
  );
};

export const ShapeCanvas = ({ shape, isSelected }: { shape: string; isSelected: boolean }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const context = canvasRef.current?.getContext("2d");
    if (!context) return;
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.clearRect(0, 0, EDITOR_SHAPE_CANVAS_PX, EDITOR_SHAPE_CANVAS_PX);
    context.scale(EDITOR_SHAPE_CANVAS_PX / AVATAR_SIZE, EDITOR_SHAPE_CANVAS_PX / AVATAR_SIZE);
    const path = new Path2D();
    outlineOf(shape).forEach(([pointX, pointY], index) =>
      index ? path.lineTo(pointX, pointY) : path.moveTo(pointX, pointY),
    );
    path.closePath();
    context.fillStyle = isSelected ? SHAPE_SELECTED_FILL : SHAPE_IDLE_FILL;
    context.fill(path);
  }, [shape, isSelected]);
  return (
    <canvas
      ref={canvasRef}
      width={EDITOR_SHAPE_CANVAS_PX}
      height={EDITOR_SHAPE_CANVAS_PX}
      data-ale-shape-canvas={shape}
    />
  );
};
