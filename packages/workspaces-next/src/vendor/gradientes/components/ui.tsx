// @ts-nocheck
import { useState } from 'react';

const TICKS = [10, 20, 30, 40, 50, 60, 70, 80, 90];

export function Slider({ label, value, min, max, step = 1, unit = '', onLive, onCommit }: { label: string; value: number; min: number; max: number; step?: number; unit?: string; onLive: (v: number) => void; onCommit: () => void }) {
  const [active, setActive] = useState(false);
  const pct = Math.min(100, Math.max(0, ((value - min) / (max - min)) * 100));
  const shown = Number.isInteger(step) ? Math.round(value) : Number(value.toFixed(2));
  const end = () => {
    if (!active) return;
    setActive(false);
    onCommit();
  };
  return (
    <label className="slider">
      <span className="slider-label" title={label}>{label}</span>
      <span className={`slider-bar ${active ? 'is-active' : ''}`}>
        <span className="slider-fill" style={{ width: `${pct}%` }} />
        {TICKS.map((t) => <span key={t} className="slider-tick" style={{ left: `${t}%` }} />)}
        <span className="slider-handle" style={{ left: `${pct}%` }} />
        <output>{shown}{unit}</output>
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          aria-label={label}
          onChange={(e) => onLive(Number(e.target.value))}
          onPointerDown={() => setActive(true)}
          onPointerUp={end}
          onPointerCancel={end}
          onLostPointerCapture={end}
          onKeyUp={onCommit}
        />
      </span>
    </label>
  );
}
