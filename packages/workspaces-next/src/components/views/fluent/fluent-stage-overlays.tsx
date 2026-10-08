import { useEffect, useRef, useState } from "react";
import { bestInkOn, ratingOf } from "./fluent-color";
import { FLUENT_CONTRAST_COLUMNS, FLUENT_CONTRAST_REFRESH_MS, FLUENT_CONTRAST_ROWS } from "./fluent-constants";

type Spot = [number, number];

interface FluentSpotRingsProps {
  spots: Spot[];
  stops: string[];
  onMove: (index: number, spot: Spot) => void;
}

// One ring per colour on the canvas: drag it (or nudge it with the arrows) and the colour is pinned there.
export const FluentSpotRings = ({ spots, stops, onMove }: FluentSpotRingsProps) => {
  const layerRef = useRef<HTMLDivElement>(null);
  const clamp = (value: number) => Math.min(100, Math.max(0, value));

  const drag = (index: number) => (event: React.PointerEvent<HTMLButtonElement>) => {
    const layer = layerRef.current;
    if (!layer) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    const move = (moveEvent: PointerEvent) => {
      const { left, top, width, height } = layer.getBoundingClientRect();
      onMove(index, [clamp(((moveEvent.clientX - left) / width) * 100), clamp(((moveEvent.clientY - top) / height) * 100)]);
    };
    const stop = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", stop);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", stop);
  };

  const nudge = (index: number) => (event: React.KeyboardEvent<HTMLButtonElement>) => {
    const step = event.shiftKey ? 5 : 1;
    const [x, y] = spots[index] ?? [50, 50];
    const next: Record<string, Spot> = { ArrowLeft: [x - step, y], ArrowRight: [x + step, y], ArrowUp: [x, y - step], ArrowDown: [x, y + step] };
    const target = next[event.key];
    if (!target) return;
    event.preventDefault();
    onMove(index, [clamp(target[0]), clamp(target[1])]);
  };

  return (
    <div className="fl-spots" ref={layerRef}>
      {spots.map(([x, y], index) => (
        <button
          key={index}
          type="button"
          className="fl-spot"
          style={{ left: `${x}%`, top: `${y}%`, "--spot": stops[index] } as React.CSSProperties}
          aria-label={`Color ${index + 1} (${stops[index]}): arrástralo o muévelo con las flechas`}
          title="Arrastra para fijar el color aquí"
          onPointerDown={drag(index)}
          onKeyDown={nudge(index)}
        >
          <span className="fl-spot-tag">{stops[index]?.toUpperCase()}</span>
        </button>
      ))}
    </div>
  );
};

interface Cell {
  ink: string;
  isLegible: boolean;
}

// Where text would stay legible: the canvas cut into a grid, each cell with the ink (black or white) that reads best on
// it, and struck through where neither reaches AA. Re-sampled while the gradient moves.
export const FluentContrastGrid = ({ canvas }: { canvas: HTMLCanvasElement | null }) => {
  const [cells, setCells] = useState<Cell[]>([]);

  useEffect(() => {
    if (!canvas) return;
    const sample = () => {
      const context = canvas.getContext("2d", { willReadFrequently: true });
      if (!context || !canvas.width || !canvas.height) return;
      const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
      const next: Cell[] = [];
      for (let row = 0; row < FLUENT_CONTRAST_ROWS; row++) {
        for (let column = 0; column < FLUENT_CONTRAST_COLUMNS; column++) {
          const x = Math.floor(((column + 0.5) / FLUENT_CONTRAST_COLUMNS) * canvas.width);
          const y = Math.floor(((row + 0.5) / FLUENT_CONTRAST_ROWS) * canvas.height);
          const offset = (y * canvas.width + x) * 4;
          const { ink, contrast } = bestInkOn([data[offset] ?? 0, data[offset + 1] ?? 0, data[offset + 2] ?? 0]);
          next.push({ ink, isLegible: ratingOf(contrast) === "AA" || ratingOf(contrast) === "AAA" });
        }
      }
      setCells(next);
    };
    sample();
    const timer = window.setInterval(sample, FLUENT_CONTRAST_REFRESH_MS);
    return () => window.clearInterval(timer);
  }, [canvas]);

  return (
    <div className="fl-contrast" style={{ gridTemplateColumns: `repeat(${FLUENT_CONTRAST_COLUMNS}, 1fr)` }} aria-hidden="true">
      {cells.map((cell, index) => (
        <span key={index} className={cell.isLegible ? "" : "is-low"} style={{ color: cell.ink }}>
          Aa
        </span>
      ))}
    </div>
  );
};
