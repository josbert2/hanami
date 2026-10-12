// @ts-nocheck
import { useEffect, useRef, useState } from 'react';
import { animTime, defaultFlowRings, renderFrame } from '../render/render';
import { stopPositions } from '../lib/color';
import { FormGizmo } from './FormGizmo';
import { nearestName } from '../lib/japanese';
import { imageBounds, onAssetReady, textBounds } from '../render/layers';
import { TYPES, type Frame, type GradientState, type Point } from '../lib/types';

const measureCtx = document.createElement('canvas').getContext('2d')!;

const RATIOS: Record<Exclude<Frame, 'fit'>, number> = { '1:1': 1, '4:5': 4 / 5, '9:16': 9 / 16, '16:9': 16 / 9 };

interface Props {
  state: GradientState;
  frame: Frame;
  paused: boolean;
  tab: 'design' | 'text' | 'image';
  showTags: boolean;
  children?: React.ReactNode;
  onMoveLayer: (layer: 'text' | 'image', x: number, y: number) => void;
  onParams: (patch: Record<string, number>) => void;
  onMovePoint: (i: number, p: Point) => void;
  onColor: (i: number, hex: string) => void;
  onCommit: () => void;
  onTime: (t: number) => void;
}

export function Preview({ state, frame, paused, tab, showTags, children, onMoveLayer, onParams, onMovePoint, onColor, onCommit, onTime }: Props) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stateRef = useRef(state);
  const clock = useRef({ elapsed: 0, last: performance.now() });
  const [size, setSize] = useState({ w: 800, h: 600 });
  const [dragging, setDragging] = useState<number | null>(null);
  const [assetTick, setAssetTick] = useState(0);
  const layerDrag = useRef<{ dx: number; dy: number } | null>(null);
  stateRef.current = state;

  // Redibuja cuando termina de cargar una fuente o una imagen.
  useEffect(() => onAssetReady(() => setAssetTick((n) => n + 1)), []);

  // Ajusta el lienzo al espacio disponible respetando el formato elegido.
  useEffect(() => {
    const el = wrapRef.current!;
    const ro = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      if (frame === 'fit') return setSize({ w: width, h: height });
      // Con un formato fijo queda un margen alrededor, dentro del área del lienzo.
      const r = RATIOS[frame];
      const w = Math.min(width - 48, (height - 48) * r);
      setSize({ w, h: w / r });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [frame]);

  const def = TYPES[state.type];
  const centers = stopPositions(state.colors.length, state.stops);
  // En Flow, sin puntos fijados los anillos se ven donde arranca cada color.
  const flowRings = state.type === 'FLOW' && !state.pinned ? defaultFlowRings(state.colors.length, state.params.scale ?? 50) : null;
  const ringAt = (i: number): Point => flowRings?.[i] ?? state.points[i] ?? [0.5, 0.5];
  const animated = def.animated && state.speed > 0 && !paused;
  const animatedRef = useRef(animated);
  animatedRef.current = animated;

  useEffect(() => {
    const canvas = canvasRef.current!;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(2, Math.round(size.w * dpr)), h = Math.max(2, Math.round(size.h * dpr));
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    const ctx = canvas.getContext('2d')!;
    const draw = () => {
      const s = stateRef.current;
      const t = animTime(clock.current.elapsed, s.speed);
      onTime(t);
      renderFrame(ctx, s, t, w, h, { maxRes: 640, pixelScale: w / 900, fast: animatedRef.current });
    };
    if (!animated) { draw(); return; }
    let raf = 0;
    clock.current.last = performance.now();
    const loop = (now: number) => {
      clock.current.elapsed += (now - clock.current.last) / 1000;
      clock.current.last = now;
      draw();
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [size, animated, state, onTime, assetTick]);

  const toPoint = (e: React.PointerEvent): Point => {
    const r = canvasRef.current!.getBoundingClientRect();
    const clamp = (v: number) => Math.min(1.1, Math.max(-0.1, v));
    return [clamp((e.clientX - r.left) / r.width), clamp((e.clientY - r.top) / r.height)];
  };

  // Caja arrastrable de la capa activa (texto o imagen), en % del lienzo.
  const layer = tab === 'design' ? null : tab;
  let box: { left: number; top: number; width: number; height: number; rotate: number } | null = null;
  // Se mide con el tamaño en pantalla (estado), no leyendo el canvas durante el render.
  const W = size.w, H = size.h;
  if (layer === 'text' && state.text.content.trim()) {
    const b = textBounds(measureCtx, state.text, W, H);
    box = { left: b.x / W, top: b.y / H, width: b.width / W, height: b.height / H, rotate: state.text.rotate };
  } else if (layer === 'image' && state.image.src) {
    const b = imageBounds(state.image, W, H);
    box = { left: b.x / W, top: b.y / H, width: b.width / W, height: b.height / H, rotate: state.image.rotate };
  }

  const startLayerDrag = (e: React.PointerEvent) => {
    if (!layer) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const [px, py] = toPoint(e);
    layerDrag.current = { dx: px - state[layer].x, dy: py - state[layer].y };
  };
  const moveLayerDrag = (e: React.PointerEvent) => {
    if (!layer || !layerDrag.current) return;
    const [px, py] = toPoint(e);
    onMoveLayer(layer, px - layerDrag.current.dx, py - layerDrag.current.dy);
  };
  const endLayerDrag = () => {
    if (!layerDrag.current) return;
    layerDrag.current = null;
    onCommit();
  };

  return (
    <div className={`preview-wrap ${frame === 'fit' ? '' : 'is-framed'}`} ref={wrapRef}>
      <div className="preview" style={frame === 'fit' ? undefined : { width: size.w, height: size.h }}>
        <canvas ref={canvasRef} />
        {box && (
          <div
            className="layer-box"
            style={{
              left: `${box.left * 100}%`,
              top: `${box.top * 100}%`,
              width: `${box.width * 100}%`,
              height: `${box.height * 100}%`,
              transform: `translate(-50%, -50%) rotate(${box.rotate}deg)`,
            }}
            onPointerDown={startLayerDrag}
            onPointerMove={moveLayerDrag}
            onPointerUp={endLayerDrag}
            onPointerCancel={endLayerDrag}
            onLostPointerCapture={endLayerDrag}
          />
        )}
        {state.type === 'FORMS' && !layer && <FormGizmo state={state} size={size} surface={canvasRef} onLive={onParams} onCommit={onCommit} />}
        {def.draggable && !layer &&
          state.colors.map((c, i) => {
            const [x, y] = ringAt(i);
            return (
              <button
                key={i}
                className={`handle ${dragging === i ? 'is-dragging' : ''}`}
                style={{ left: `${x * 100}%`, top: `${y * 100}%` }}
                aria-label={`Mover el color ${i + 1}`}
                onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); setDragging(i); }}
                onPointerMove={(e) => dragging === i && onMovePoint(i, toPoint(e))}
                onPointerUp={() => { setDragging(null); onCommit(); }}
                onPointerCancel={() => setDragging(null)}
                onLostPointerCapture={() => setDragging((d) => (d === i ? null : d))}
              >
                <i style={{ background: c }} />
              </button>
            );
          })}
        {showTags && (
          <ul className="color-tags">
            {state.colors.map((c, i) => (
              <li key={i}>
                <label className="color-tag" style={{ top: `calc(${centers[i] * 84}% + 14px)` }}>
                  <span className="color-tag-dot" style={{ background: c }} />
                  <span className="color-tag-name">{nearestName(c).e}</span>
                  <span className="color-tag-hex">{c}</span>
                  <input type="color" value={c.toLowerCase()} onChange={(e) => onColor(i, e.target.value.toUpperCase())} onBlur={onCommit} aria-label={`Cambiar ${nearestName(c).e}`} />
                </label>
              </li>
            ))}
          </ul>
        )}
      </div>
      {children}
    </div>
  );
}
