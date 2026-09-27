import { useSignal } from "@preact/signals";
import { useEffect } from "preact/hooks";

interface DotMatrixCheckProps {
  dotSize?: number;
  gap?: number;
  color?: string;
}

// Dot-matrix check mark in the same pixel language as the triangle loader: dots light up along the stroke.
const CHECK_PATH: Array<[number, number]> = [
  [2, 0],
  [3, 1],
  [4, 2],
  [3, 3],
  [2, 4],
  [1, 5],
  [0, 6],
];
const COLUMN_COUNT = 7;
const ROW_COUNT = 5;
const DRAW_MS = 520;
const DIM_OPACITY = 0.15;

export const DotMatrixCheck = ({ dotSize = 2, gap = 1, color = "#3ecf8e" }: DotMatrixCheckProps) => {
  const drawProgress = useSignal(0);
  const cellSize = dotSize + gap;

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      drawProgress.value = 1;
      return;
    }
    const startTime = performance.now();
    let frameId = 0;
    const tick = (now: number) => {
      drawProgress.value = Math.min(1, (now - startTime) / DRAW_MS);
      if (drawProgress.value < 1) frameId = requestAnimationFrame(tick);
    };
    frameId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameId);
  }, []);

  const litDots = drawProgress.value * CHECK_PATH.length;

  return (
    <span
      role="img"
      aria-label="Hecho"
      className="relative inline-block shrink-0"
      style={{ width: cellSize * COLUMN_COUNT - gap, height: cellSize * ROW_COUNT - gap, color }}
    >
      {CHECK_PATH.map(([row, column], pathIndex) => (
        <span
          key={pathIndex}
          className="absolute"
          style={{
            width: dotSize,
            height: dotSize,
            left: column * cellSize,
            top: row * cellSize,
            background: "currentColor",
            opacity: DIM_OPACITY + (1 - DIM_OPACITY) * Math.max(0, Math.min(1, litDots - pathIndex)),
          }}
        />
      ))}
    </span>
  );
};
