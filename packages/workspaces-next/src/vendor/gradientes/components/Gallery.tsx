// @ts-nocheck
import { useEffect, useMemo, useState } from 'react';
import { PRESETS, stateFromPreset } from '../lib/presets';
import { CATEGORIES, TYPES, type GradientState, type GradientType } from '../lib/types';
import { animTime, renderFrame } from '../render/render';

const THUMB_W = 360, THUMB_H = 240;
const thumbCache = new Map<string, string>();

function thumbKey(s: GradientState) {
  return JSON.stringify([s.type, s.colors, s.stops, s.params, s.points, s.grain, s.soften, s.text.content]);
}

/** Dibuja miniaturas de a una por cuadro para no congelar la página. */
function useThumbs(items: GradientState[]) {
  const [, tick] = useState(0);
  useEffect(() => {
    let cancelled = false;
    const pending = items.filter((s) => !thumbCache.has(thumbKey(s)));
    const canvas = document.createElement('canvas');
    canvas.width = THUMB_W;
    canvas.height = THUMB_H;
    const ctx = canvas.getContext('2d')!;
    const step = () => {
      if (cancelled || !pending.length) return;
      const s = pending.shift()!;
      renderFrame(ctx, s, animTime(0, s.speed), THUMB_W, THUMB_H, { maxRes: 360, pixelScale: THUMB_W / 900 });
      thumbCache.set(thumbKey(s), canvas.toDataURL('image/jpeg', 0.85));
      tick((n) => n + 1);
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
    return () => { cancelled = true; };
  }, [items]);
  return (s: GradientState) => thumbCache.get(thumbKey(s));
}

interface Props {
  title: string;
  /** Si viene, se muestra esta lista (Guardados) en vez de los presets. */
  items?: GradientState[];
  base: GradientState;
  onOpen: (s: GradientState) => void;
  onRemove?: (index: number) => void;
  empty?: string;
}

export function Gallery({ title, items, base, onOpen, onRemove, empty }: Props) {
  const [category, setCategory] = useState('all');
  const all = useMemo(() => {
    if (items) return items;
    return (Object.keys(PRESETS) as GradientType[]).flatMap((t) => PRESETS[t].map((p) => stateFromPreset(t, p, base)));
    // Los presets sólo dependen de la base para conservar texto e imagen.
  }, [items, base]);
  const visible = useMemo(() => {
    if (category === 'all') return all;
    const types = CATEGORIES.find((c) => c.id === category)!.types;
    return all.filter((s) => types.includes(s.type));
  }, [all, category]);
  const thumb = useThumbs(visible);

  return (
    <section className="gallery">
      <div className="gallery-head">
        <h2>{title}</h2>
        {!items && (
          <div className="pills-nav">
            {[{ id: 'all', label: 'Todos' }, ...CATEGORIES.filter((c) => c.id !== 'popular')].map((c) => (
              <button key={c.id} className={`pill ${c.id === category ? 'is-active' : ''}`} onClick={() => setCategory(c.id)}>{c.label}</button>
            ))}
          </div>
        )}
      </div>
      {!visible.length && <p className="hint">{empty}</p>}
      <div className="gallery-grid">
        {visible.map((s, i) => {
          const src = thumb(s);
          return (
            <article key={`${s.type}-${s.name}-${i}`} className="card">
              <button className="card-thumb" onClick={() => onOpen(s)} aria-label={`Abrir ${s.name}`}>
                {src ? <img src={src} alt="" /> : <span className="card-placeholder" style={{ background: `linear-gradient(135deg, ${s.colors.join(', ')})` }} />}
              </button>
              <div className="card-meta">
                <div>
                  <strong>{s.name}</strong>
                  <span>{TYPES[s.type].label}</span>
                </div>
                {onRemove && <button className="icon-btn" onClick={() => onRemove(i)} aria-label={`Borrar ${s.name}`}>×</button>}
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
