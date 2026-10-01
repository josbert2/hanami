import { useSignal } from "@preact/signals";
import { useEffect } from "preact/hooks";
import { cancelFrame, requestFrame } from "~web/utils/request-frame";

interface DotMatrixTriangleProps {
  dotSize?: number;
  gap?: number;
  color?: string;
}

interface TriangleCell {
  row: number;
  column: number;
  pathIndex: number;
}

// Port of Dot Matrix's `dotm-triangle-13` (zzzzshawn/matrix): a soft trail zigzags up a triangle mask.
const MATRIX_COLUMNS = 7;
const FIRST_ROW = 1;
const ROW_COUNT = 4;
const BASE_OPACITY = 0.22;
const PEAK_OPACITY = 0.95;
const TRAIL_SPAN = 4.25;
const CYCLE_MS = 1400;
const SPEED = 1.65;

const SERPENT_PATH: Array<[number, number]> = [
  [4, 0],
  [4, 2],
  [4, 4],
  [4, 6],
  [3, 5],
  [3, 3],
  [3, 1],
  [2, 2],
  [2, 4],
  [1, 3],
];

const TRIANGLE_CELLS: Array<TriangleCell> = SERPENT_PATH.map(([row, column], pathIndex) => ({
  row,
  column,
  pathIndex,
}));

const positiveModulo = (value: number, modulus: number) => ((value % modulus) + modulus) % modulus;

const smoothstep = (edgeStart: number, edgeEnd: number, value: number) => {
  const progress = Math.max(0, Math.min(1, (value - edgeStart) / (edgeEnd - edgeStart)));
  return progress * progress * (3 - 2 * progress);
};

const getCellOpacity = (cell: TriangleCell, phase: number) => {
  const head = phase * SERPENT_PATH.length;
  const distanceBehindHead = positiveModulo(head - cell.pathIndex, SERPENT_PATH.length);
  const glow = 1 - smoothstep(0, TRAIL_SPAN, distanceBehindHead);
  return BASE_OPACITY + glow * (PEAK_OPACITY - BASE_OPACITY);
};

export const DotMatrixTriangle = ({ dotSize = 2, gap = 1, color = "#a78bfa" }: DotMatrixTriangleProps) => {
  const phase = useSignal(0);
  const cellSize = dotSize + gap;

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const cycleMs = CYCLE_MS / SPEED;
    const startTime = performance.now();
    let frameId = 0;
    const tick = (now: number) => {
      phase.value = positiveModulo(now - startTime, cycleMs) / cycleMs;
      frameId = requestFrame(tick);
    };
    frameId = requestFrame(tick);
    return () => cancelFrame(frameId);
  }, []);

  return (
    <span
      role="status"
      aria-label="Trabajando"
      className="relative inline-block shrink-0"
      style={{ width: cellSize * MATRIX_COLUMNS - gap, height: cellSize * ROW_COUNT - gap, color }}
    >
      {TRIANGLE_CELLS.map((cell) => (
        <span
          key={cell.pathIndex}
          className="absolute"
          style={{
            width: dotSize,
            height: dotSize,
            left: cell.column * cellSize,
            top: (cell.row - FIRST_ROW) * cellSize,
            background: "currentColor",
            opacity: getCellOpacity(cell, phase.value),
          }}
        />
      ))}
    </span>
  );
};
