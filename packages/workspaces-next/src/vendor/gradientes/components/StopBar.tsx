// @ts-nocheck
import { useRef, useState } from 'react';
import { stopPositions } from '../lib/color';

const MIN_GAP = 0.04;

interface Props {
  colors: string[];
  stops: number[];
  selected: number;
  onSelect: (i: number) => void;
  onLive: (stops: number[]) => void;
  onCommit: () => void;
}

/** Barra de bandas: cada marca separa dos colores; el anillo marca la banda seleccionada. */
export function StopBar({ colors, stops, selected, onSelect, onLive, onCommit }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState<number | null>(null);
  const edges = [0, ...stops, 1];
  const centers = stopPositions(colors.length, stops);
  const sel = Math.min(selected, colors.length - 1);

  const clamp = (i: number, v: number) => Math.min((stops[i + 1] ?? 1) - MIN_GAP, Math.max((stops[i - 1] ?? 0) + MIN_GAP, v));
  const move = (i: number, clientX: number) => {
    const r = ref.current!.getBoundingClientRect();
    onLive(stops.map((s, j) => (j === i ? clamp(i, (clientX - r.left) / r.width) : s)));
  };

  const pickBand = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest('.stopbar-grab')) return;
    const r = ref.current!.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width;
    const i = edges.findIndex((d, k) => k > 0 && x <= d) - 1;
    onSelect(Math.max(0, i));
  };

  return (
    <div className="stopbar" ref={ref} onPointerDown={pickBand}>
      <div className="stopbar-fill" style={{ background: `linear-gradient(90deg in oklab, ${colors.map((c, i) => `${c} ${(centers[i] * 100).toFixed(2)}%`).join(', ')})` }} />
      <div className="stopbar-active" style={{ left: `${edges[sel] * 100}%`, width: `${(edges[sel + 1] - edges[sel]) * 100}%` }} />
      {stops.map((s, i) => (
        <button
          key={i}
          className="stopbar-grab"
          style={{ left: `${s * 100}%` }}
          role="slider"
          aria-label={`Límite entre el color ${i + 1} y el ${i + 2}`}
          aria-valuenow={Math.round(s * 100)}
          aria-valuemin={0}
          aria-valuemax={100}
          onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); setActive(i); }}
          onPointerMove={(e) => active === i && move(i, e.clientX)}
          onPointerUp={() => { setActive(null); onCommit(); }}
          onPointerCancel={() => setActive(null)}
          onLostPointerCapture={() => setActive((a) => (a === i ? null : a))}
          onKeyDown={(e) => {
            if (e.key === 'ArrowLeft') onLive(stops.map((x, j) => (j === i ? clamp(i, x - 0.01) : x)));
            if (e.key === 'ArrowRight') onLive(stops.map((x, j) => (j === i ? clamp(i, x + 0.01) : x)));
          }}
          onKeyUp={onCommit}
        />
      ))}
    </div>
  );
}
