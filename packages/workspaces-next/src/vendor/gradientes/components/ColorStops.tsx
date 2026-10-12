// @ts-nocheck
import { useRef, useState } from 'react';
import { FAMILIES, JAPANESE_COLORS, contrastGrade, familyOf, nearestName, type Family } from '../lib/japanese';

const MAX_COLORS = 8;

type Filter = 'custom' | 'all' | Family;
const FAMILY_LABEL: Record<Family, string> = {
  Grey: 'Gris', Red: 'Rojo', Yellow: 'Amarillo', Green: 'Verde', Blue: 'Azul', Purple: 'Morado', Brown: 'Marrón',
};

export const IconGrip = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    {[6, 12, 18].flatMap((y) => [9, 15].map((x) => <circle key={`${x}-${y}`} cx={x} cy={y} r="1.6" />))}
  </svg>
);
export const IconCaret = ({ className }: { className?: string }) => (
  <svg className={className} width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M6 9l6 6 6-6" />
  </svg>
);
export const IconClose = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
    <path d="M18 6L6 18M6 6l12 12" />
  </svg>
);
export const IconPlus = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
    <path d="M12 5v14M5 12h14" />
  </svg>
);

function Picker({ color, onLive, onPick, onCommit }: { color: string; onLive: (hex: string) => void; onPick: (hex: string) => void; onCommit: () => void }) {
  const [filter, setFilter] = useState<Filter>(() => familyOf(color));
  const list = filter === 'all' || filter === 'custom' ? JAPANESE_COLORS : JAPANESE_COLORS.filter((c) => familyOf(c.x) === filter);

  return (
    <div className="stop-pop">
      <div className="pillrow pillrow--tight">
        <button className={`pill ${filter === 'custom' ? 'is-active' : ''}`} onClick={() => setFilter('custom')}>Personalizado</button>
        <button className={`pill ${filter === 'all' ? 'is-active' : ''}`} onClick={() => setFilter('all')}>Todos</button>
        {FAMILIES.map((f) => (
          <button key={f} className={`pill ${filter === f ? 'is-active' : ''}`} onClick={() => setFilter(f)}>{FAMILY_LABEL[f]}</button>
        ))}
      </div>
      {filter === 'custom' ? (
        <div className="stop-custom">
          <label className="stop-custom-swatch" style={{ background: color }}>
            <input type="color" aria-label="Elegir color" value={color.toLowerCase()} onChange={(e) => onLive(e.target.value.toUpperCase())} onBlur={onCommit} />
          </label>
          <input
            className="hex"
            aria-label="Código hex"
            defaultValue={color}
            key={color}
            spellCheck={false}
            onBlur={(e) => {
              const v = e.target.value.trim().replace('#', '');
              if (/^[0-9a-fA-F]{6}$/.test(v)) onPick(`#${v.toUpperCase()}`);
              else e.target.value = color;
            }}
            onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
          />
        </div>
      ) : (
        <div className="palette">
          {list.map((c) => (
            <button
              key={c.r}
              className={`palette-swatch ${c.x === color ? 'is-active' : ''}`}
              title={`${c.e} · ${c.x}`}
              style={{ background: c.x }}
              onClick={() => onPick(c.x)}
            />
          ))}
        </div>
      )}
    </div>
  );
}

interface Props {
  colors: string[];
  selected: number;
  onSelect: (i: number) => void;
  onLive: (colors: string[]) => void;
  onChange: (colors: string[], order?: number[]) => void;
  onCommit: () => void;
}

/** Lista de colores: arrastrar para reordenar, desplegar para elegir de la paleta, quitar y agregar. */
export function ColorStops({ colors, selected, onSelect: setSelected, onLive, onChange, onCommit }: Props) {
  const [open, setOpen] = useState<number | null>(null);
  const [drag, setDrag] = useState<{ from: number; to: number } | null>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const reorder = (from: number, to: number) => {
    if (from === to || to < 0 || to >= colors.length) return;
    const order = colors.map((_, i) => i);
    order.splice(to, 0, order.splice(from, 1)[0]);
    onChange(order.map((i) => colors[i]), order);
    setSelected(to);
    setOpen(null);
  };

  const rowAt = (clientY: number) => {
    const rows = [...listRef.current!.querySelectorAll<HTMLElement>('.stop-cell')];
    const i = rows.findIndex((r) => clientY < r.getBoundingClientRect().top + r.offsetHeight / 2);
    return i === -1 ? rows.length - 1 : i;
  };

  return (
    <div className="stops" ref={listRef}>
      {colors.map((c, i) => {
        const named = nearestName(c);
        const isOpen = open === i;
        const dragging = drag?.from === i;
        return (
          <div key={i} className={`stop-cell ${dragging ? 'is-dragging' : ''} ${drag && drag.to === i && drag.from !== i ? 'is-target' : ''}`} data-open={isOpen}>
            <div className={`stop-row ${selected === i || isOpen ? 'is-on' : ''}`}>
              <span
                className="stop-grip"
                role="button"
                tabIndex={0}
                title="Arrastra para reordenar"
                aria-label={`Reordenar ${named.e}, posición ${i + 1} de ${colors.length} · las flechas lo mueven`}
                onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); setDrag({ from: i, to: i }); }}
                onPointerMove={(e) => drag?.from === i && setDrag({ from: i, to: rowAt(e.clientY) })}
                onPointerUp={() => { if (drag) reorder(drag.from, drag.to); setDrag(null); }}
                onPointerCancel={() => setDrag(null)}
                onLostPointerCapture={() => setDrag(null)}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowUp') { e.preventDefault(); reorder(i, i - 1); }
                  if (e.key === 'ArrowDown') { e.preventDefault(); reorder(i, i + 1); }
                }}
              >
                <IconGrip />
              </span>
              <button className="stop-main" aria-expanded={isOpen} onClick={() => { setSelected(i); setOpen(isOpen ? null : i); }}>
                <i className="stop-dot" style={{ background: c }} />
                <span className="stop-names">
                  <span className="stop-title">{named.e}</span>
                  <span className="stop-sub">{c} · {contrastGrade(c)}</span>
                </span>
                <span className="stop-caret"><IconCaret /></span>
              </button>
              <button className="stop-remove" aria-label="Quitar color" disabled={colors.length <= 2} onClick={() => { const keep = colors.map((_, j) => j).filter((j) => j !== i); onChange(keep.map((j) => colors[j]), keep); setOpen(null); setSelected(0); }}>
                <IconClose />
              </button>
            </div>
            {isOpen && (
              <Picker
                color={c}
                onLive={(hex) => onLive(colors.map((x, j) => (j === i ? hex : x)))}
                onPick={(hex) => onChange(colors.map((x, j) => (j === i ? hex : x)))}
                onCommit={onCommit}
              />
            )}
          </div>
        );
      })}
      {colors.length < MAX_COLORS && (
        <button className="add-stop" onClick={() => { onChange([...colors, colors[colors.length - 1]]); setOpen(colors.length); setSelected(colors.length); }}>
          <IconPlus />
          <span>Agregar color</span>
        </button>
      )}
    </div>
  );
}
