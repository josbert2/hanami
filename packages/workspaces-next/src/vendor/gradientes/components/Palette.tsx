// @ts-nocheck
import { useMemo, useState } from 'react';
import { hexToOklab, luminance } from '../lib/color';
import { JAPANESE_COLORS } from '../lib/japanese';

type Sort = 'hue' | 'light' | 'name';

interface Props {
  current: string[];
  onAdd: (hex: string) => void;
}

const hue = (hex: string) => {
  const [, a, b] = hexToOklab(hex);
  const chroma = Math.hypot(a, b);
  // Los grises al final, ordenados por luz.
  return chroma < 0.03 ? 10 + (1 - luminance(hex)) : (Math.atan2(b, a) + Math.PI * 2 + 0.6) % (Math.PI * 2);
};

export function Palette({ current, onAdd }: Props) {
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<Sort>('hue');

  const list = useMemo(() => {
    const q = query.trim().toLowerCase().replace('#', '');
    const filtered = JAPANESE_COLORS.filter((c) => !q || [c.k, c.r, c.e, c.x].some((v) => v.toLowerCase().replace('#', '').includes(q)));
    const sorted = [...filtered];
    if (sort === 'hue') sorted.sort((a, b) => hue(a.x) - hue(b.x));
    if (sort === 'light') sorted.sort((a, b) => luminance(b.x) - luminance(a.x));
    if (sort === 'name') sorted.sort((a, b) => a.r.localeCompare(b.r));
    return sorted;
  }, [query, sort]);

  return (
    <section className="gallery">
      <div className="gallery-head">
        <div>
          <h2>Paleta</h2>
          <p className="hint" style={{ margin: '4px 0 0' }}>Colores tradicionales japoneses. Haz clic en uno para agregarlo a tu gradiente.</p>
        </div>
        <div className="palette-tools">
          <input className="search" placeholder="Buscar por nombre o hex…" value={query} onChange={(e) => setQuery(e.target.value)} />
          <div className="pills-nav">
            {([['hue', 'Tono'], ['light', 'Luz'], ['name', 'Nombre']] as const).map(([id, label]) => (
              <button key={id} className={`pill ${id === sort ? 'is-active' : ''}`} onClick={() => setSort(id)}>{label}</button>
            ))}
          </div>
        </div>
      </div>
      <div className="palette-grid">
        {list.map((c) => {
          const inUse = current.includes(c.x);
          const dark = luminance(c.x) < 0.35;
          return (
            <button key={c.r} className={`swatch-card ${dark ? 'is-dark' : ''}`} style={{ background: c.x }} onClick={() => onAdd(c.x)}>
              <span className="swatch-kanji">{c.k}</span>
              <span className="swatch-info">
                <strong>{c.r}</strong>
                <span>{c.e}</span>
                <code>{c.x}</code>
              </span>
              {inUse && <span className="swatch-badge">En uso</span>}
            </button>
          );
        })}
      </div>
      {!list.length && <p className="hint">No hay colores que coincidan con “{query}”.</p>}
    </section>
  );
}
