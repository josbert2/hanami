// @ts-nocheck
import { useRef, useState } from 'react';
import { SILHOUETTES } from '../lib/shapes';
import { TYPES, type GradientState } from '../lib/types';

type Mode = 'move' | 'scale' | 'rotate';

interface Props {
  state: GradientState;
  /** Tamaño del lienzo en pantalla (px). */
  size: { w: number; h: number };
  /** El lienzo, para medir en el momento del arrastre. */
  surface: React.RefObject<HTMLCanvasElement | null>;
  onLive: (patch: Record<string, number>) => void;
  onCommit: () => void;
}

const range = (key: string) => TYPES.FORMS.controls.find((c) => c.key === key)!;
const clamp = (key: string, v: number) => {
  const c = range(key);
  return Math.min(c.max, Math.max(c.min, v));
};

/** Caja de selección de la forma: arrastrar mueve, las esquinas escalan y el punto de arriba rota. */
export function FormGizmo({ state, size, surface, onLive, onCommit }: Props) {
  const p = state.params;
  const shape = SILHOUETTES[Math.round(p.shape ?? 0)] ?? SILHOUETTES[0];
  const drag = useRef<{ mode: Mode; x0: number; y0: number; px: number; py: number; size: number; rot: number; d0: number; a0: number } | null>(null);
  const [selected, setSelected] = useState(false);

  // Caja en % del lienzo: no depende de leer el DOM durante el render.
  const S = (Math.min(size.w, size.h) * p.size) / 100;
  const md = Math.max(shape.w, shape.h);
  const bw = (S * shape.w) / md * (p.stretchX / 100);
  const bh = (S * shape.h) / md * (p.stretchY / 100);

  const geometry = () => {
    const r = surface.current!.getBoundingClientRect();
    return { r, cx: r.left + (r.width * p.x) / 100, cy: r.top + (r.height * p.y) / 100 };
  };

  const start = (mode: Mode) => (e: React.PointerEvent) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    setSelected(true);
    const { cx, cy } = geometry();
    drag.current = {
      mode, x0: e.clientX, y0: e.clientY, px: p.x, py: p.y, size: p.size, rot: p.rotate,
      d0: Math.hypot(e.clientX - cx, e.clientY - cy), a0: Math.atan2(e.clientY - cy, e.clientX - cx),
    };
  };

  const move = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    e.stopPropagation();
    const { r, cx, cy } = geometry();
    if (d.mode === 'move') {
      onLive({ x: clamp('x', d.px + ((e.clientX - d.x0) / r.width) * 100), y: clamp('y', d.py + ((e.clientY - d.y0) / r.height) * 100) });
    } else if (d.mode === 'scale') {
      const k = Math.hypot(e.clientX - cx, e.clientY - cy) / Math.max(1, d.d0);
      onLive({ size: clamp('size', d.size * k) });
    } else {
      let rot = d.rot + ((Math.atan2(e.clientY - cy, e.clientX - cx) - d.a0) * 180) / Math.PI;
      rot = ((rot + 540) % 360) - 180;
      // Imán a múltiplos de 15° manteniendo Shift.
      if (e.shiftKey) rot = Math.round(rot / 15) * 15;
      onLive({ rotate: Math.round(rot) });
    }
  };

  const end = () => {
    if (!drag.current) return;
    drag.current = null;
    onCommit();
  };
  const handlers = { onPointerMove: move, onPointerUp: end, onPointerCancel: end, onLostPointerCapture: end };

  return (
    <div
      className={`form-gizmo ${selected ? 'is-selected' : ''}`}
      role="button"
      tabIndex={-1}
      aria-label="Forma: arrastra para mover"
      style={{ left: `${p.x}%`, top: `${p.y}%`, width: bw, height: bh, transform: `translate(-50%, -50%) rotate(${p.rotate}deg) skewX(${p.skew}deg)` }}
      onPointerDown={start('move')}
      onDoubleClick={() => setSelected(false)}
      {...handlers}
    >
      {selected && (
        <>
          {(['nw', 'ne', 'sw', 'se'] as const).map((c) => (
            <span key={c} className={`gizmo-corner gizmo-${c}`} onPointerDown={start('scale')} {...handlers} />
          ))}
          <span className="gizmo-rotate" onPointerDown={start('rotate')} {...handlers} />
        </>
      )}
    </div>
  );
}
