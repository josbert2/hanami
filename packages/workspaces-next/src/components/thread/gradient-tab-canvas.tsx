import { type CSSProperties, useEffect, useRef } from "react";
import { PRESETS, stateFromPreset } from "@/vendor/gradientes/lib/presets";
import type { GradientType } from "@/vendor/gradientes/lib/types";
import { animTime, renderFrame } from "@/vendor/gradientes/render/render";

// Fluent's (Gradientes) engine drawing one preset into a small canvas: no title or image layers, just the gradient.
// Animated at ~30 fps while the window is visible; `still` draws a single frame.
const FRAME_MS = 1000 / 30;

export const gradientStateFor = (type: string, presetName: string) => {
  const list = PRESETS[type as GradientType] ?? [];
  const preset = list.find((candidate) => candidate.name === presetName) ?? list[0];
  if (!preset) return null;
  const state = stateFromPreset(type as GradientType, preset);
  return { ...state, text: { ...state.text, content: "" }, extraTexts: [], image: { ...state.image, src: null } };
};

interface GradientCanvasProps {
  type: string;
  presetName: string;
  speed?: number;
  still?: boolean;
  className?: string;
  style?: CSSProperties;
}

export const GradientCanvas = ({ type, presetName, speed, still = false, className, style }: GradientCanvasProps) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = canvasRef.current;
    const state = gradientStateFor(type, presetName);
    if (!canvas || !state) return;
    if (speed !== undefined) state.speed = speed;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    let frame = 0;
    let last = 0;
    const started = performance.now();
    const draw = (now: number) => {
      const rect = canvas.getBoundingClientRect();
      const scale = Math.min(2, window.devicePixelRatio || 1);
      const width = Math.max(1, Math.round(rect.width * scale));
      const height = Math.max(1, Math.round(rect.height * scale));
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      renderFrame(ctx, state, still ? animTime(0, state.speed) : animTime((now - started) / 1000, state.speed), width, height, { maxRes: 320, fast: true });
    };
    const loop = (now: number) => {
      frame = requestAnimationFrame(loop);
      if (document.hidden || now - last < FRAME_MS) return;
      last = now;
      draw(now);
    };
    if (still) draw(performance.now());
    else frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, [type, presetName, speed, still]);
  return <canvas ref={canvasRef} className={className} style={style} aria-hidden="true" />;
};
