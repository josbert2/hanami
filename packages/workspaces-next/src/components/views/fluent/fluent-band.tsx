import { useRef } from "react";
import { FLUENT_MIN_BAND_GAP } from "./fluent-constants";

interface FluentBandProps {
  stops: string[];
  divs: number[];
  onChange: (divs: number[]) => void;
}

// Where each colour reaches, as a strip: the colours sit at the middle of their band, and every handle is a border
// between two bands that you drag.
export const FluentBand = ({ stops, divs, onChange }: FluentBandProps) => {
  const bandRef = useRef<HTMLDivElement>(null);
  const edges = [0, ...divs, 1];
  const background = `linear-gradient(90deg in oklab, ${stops.map((color, index) => `${color} ${(((edges[index] ?? 0) + (edges[index + 1] ?? 1)) / 2) * 100}%`).join(", ")})`;

  const drag = (index: number) => (event: React.PointerEvent<HTMLButtonElement>) => {
    const band = bandRef.current;
    if (!band) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    const move = (moveEvent: PointerEvent) => {
      const { left, width } = band.getBoundingClientRect();
      const low = (divs[index - 1] ?? 0) + FLUENT_MIN_BAND_GAP;
      const high = (divs[index + 1] ?? 1) - FLUENT_MIN_BAND_GAP;
      const position = Math.min(high, Math.max(low, (moveEvent.clientX - left) / width));
      onChange(divs.map((current, currentIndex) => (currentIndex === index ? position : current)));
    };
    const stop = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", stop);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", stop);
  };

  const nudge = (index: number) => (event: React.KeyboardEvent<HTMLButtonElement>) => {
    const step = event.key === "ArrowLeft" ? -0.01 : event.key === "ArrowRight" ? 0.01 : 0;
    if (!step) return;
    event.preventDefault();
    const low = (divs[index - 1] ?? 0) + FLUENT_MIN_BAND_GAP;
    const high = (divs[index + 1] ?? 1) - FLUENT_MIN_BAND_GAP;
    onChange(divs.map((current, currentIndex) => (currentIndex === index ? Math.min(high, Math.max(low, current + step)) : current)));
  };

  return (
    <div className="fl-band" ref={bandRef} style={{ background }}>
      {divs.map((position, index) => (
        <button
          key={index}
          type="button"
          className="fl-band-handle"
          style={{ left: `${position * 100}%` }}
          aria-label={`Borde entre el color ${index + 1} y el ${index + 2}: ${Math.round(position * 100)}%`}
          onPointerDown={drag(index)}
          onKeyDown={nudge(index)}
        />
      ))}
    </div>
  );
};
