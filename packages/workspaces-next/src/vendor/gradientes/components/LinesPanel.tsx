// @ts-nocheck
import { useEffect, useMemo, useState } from 'react';
import { evenStops } from '../lib/color';
import { CLOSED_FORMS, GLOW_LAYOUTS, LINE_FORMS, LINE_LAYOUTS, type LineLayout, type LineSpec } from '../lib/lines';
import { PRESETS, applyTexts, stateFromPreset } from '../lib/presets';
import type { GradientState } from '../lib/types';
import { drawLineSet } from '../render/lines';
import { Slider } from './ui';

interface Props {
  state: GradientState;
  onLive: (s: GradientState) => void;
  onChange: (s: GradientState) => void;
  onCommit: () => void;
}

const MAX_LINES = 12;
const thumbs = new Map<string, string>();

/** Miniatura del arreglo con sus colores (o los actuales si no trae). */
function layoutThumb(layout: LineLayout, colors: string[]) {
  const key = `${layout.id}|${colors.join()}`;
  let src = thumbs.get(key);
  if (!src) {
    const c = document.createElement('canvas');
    c.width = 120;
    c.height = 150;
    drawLineSet(c.getContext('2d')!, colors, layout.lines, 120, 150, 20.75);
    src = c.toDataURL('image/jpeg', 0.85);
    thumbs.set(key, src);
  }
  return src;
}

const GLOW_FORMS = new Set([...CLOSED_FORMS, 'scribble', 'ring']);

export function LinesPanel({ state, onLive, onChange, onCommit }: Props) {
  const glow = state.type === 'GLOW';
  const layouts = glow ? GLOW_LAYOUTS : LINE_LAYOUTS;
  const lines = state.lines ?? layouts[0].lines;
  const [sel, setSel] = useState(0);
  const i = Math.min(sel, lines.length - 1);
  const line = lines[i];
  const closed = CLOSED_FORMS.has(line.form);
  const [, redraw] = useState(0);
  useEffect(() => { document.fonts?.ready.then(() => redraw((n) => n + 1)); }, []);

  const forms = useMemo(() => LINE_FORMS.filter((f) => (glow ? GLOW_FORMS.has(f.id) : !f.closed)), [glow]);

  const setLines = (next: LineSpec[], commit = true) => (commit ? onChange : onLive)({ ...state, lines: next });
  const patch = (p: Partial<LineSpec>, commit = false) => setLines(lines.map((l, j) => (j === i ? { ...l, ...p } : l)), commit);

  const pickLayout = (layout: LineLayout) => {
    const colors = layout.stops?.length ? [...layout.stops] : state.colors;
    const next: GradientState = {
      ...state,
      name: layout.name,
      colors,
      stops: evenStops(colors.length),
      lines: layout.lines.map((l) => ({ ...l })),
    };
    setSel(0);
    onChange(applyTexts(next, layout.texts, colors[0]));
  };

  const pickForm = (form: string) => {
    const def = LINE_FORMS.find((f) => f.id === form)!.defaults;
    const extra = form === 'ring' || form === 'sq' ? { shift: 70, span: 60 } : {};
    patch({ ...def, form, pts: undefined, x: line.x, y: line.y, ...extra }, true);
  };

  const s = (label: string, key: keyof LineSpec, min: number, max: number, unit = '', fallback = 0) => (
    <Slider key={key} label={label} value={(line[key] as number) ?? fallback} min={min} max={max} unit={unit} onLive={(v) => patch({ [key]: v })} onCommit={onCommit} />
  );

  const activeLayout = layouts.find((l) => l.lines.length === lines.length && l.lines.every((x, k) => x.form === lines[k].form && x.seed === lines[k].seed));

  return (
    <>
      <section className="group">
        <h4>Presets <span className="h4-note">{glow ? 'formas que brillan' : 'arreglos de tubos'}</span></h4>
        <div className="layout-grid">
          {layouts.map((l) => (
            <button key={l.id} className={`layout-chip ${activeLayout?.id === l.id ? 'is-active' : ''}`} onClick={() => pickLayout(l)}>
              <img src={layoutThumb(l, l.stops?.length ? l.stops : state.colors)} alt="" />
              <span>{l.name}</span>
            </button>
          ))}
        </div>
      </section>

      <section className="group">
        <h4>Colores <span className="h4-note">cambia la paleta del arreglo</span></h4>
        <div className="presets">
          {PRESETS[state.type].map((p) => {
            const cols = p.colors;
            const step = 100 / cols.length;
            return (
              <button key={p.name} className={`preset ${p.colors.join() === state.colors.join() ? 'is-active' : ''}`} onClick={() => onChange({ ...stateFromPreset(state.type, p, state), lines: state.lines, text: state.text, extraTexts: state.extraTexts })}>
                <i className="preset-disc" style={{ background: `conic-gradient(from -90deg, ${cols.map((c, k) => `${c} ${k * step}% ${(k + 1) * step}%`).join(', ')})` }} />
                <span className="preset-name">{p.name}</span>
              </button>
            );
          })}
        </div>
      </section>

      <section className="group">
        <div className="group-head">
          <h4>{glow ? 'Formas' : 'Líneas'} <span className="h4-count" style={{ float: 'none', marginLeft: 6 }}>{lines.length}</span></h4>
          <div className="spot-actions" style={{ flexWrap: 'nowrap' }}>
            <button className="pill-dark" disabled={lines.length >= MAX_LINES} onClick={() => { setLines([...lines, { ...line, seed: line.seed + 101, x: Math.min(100, line.x + 8), y: Math.min(100, line.y + 8) }]); setSel(lines.length); }}>Duplicar</button>
            <button className="pill-dark" disabled={lines.length <= 1} onClick={() => { setLines(lines.filter((_, j) => j !== i)); setSel(Math.max(0, i - 1)); }}>Quitar</button>
          </div>
        </div>
        {lines.length > 1 && (
          <div className="pillrow pillrow--tight" style={{ marginBottom: 10 }}>
            {lines.map((_, j) => (
              <button key={j} className={`pill ${j === i ? 'is-active' : ''}`} onClick={() => setSel(j)}>{glow ? 'Forma' : 'Línea'} {j + 1}</button>
            ))}
          </div>
        )}
        <div className="pillrow pillrow--tight">
          {forms.map((f) => (
            <button key={f.id} className={`pill ${f.id === line.form ? 'is-active' : ''}`} onClick={() => pickForm(f.id)}>{f.name}</button>
          ))}
          <button className="pill" onClick={() => patch({ seed: Math.floor(Math.random() * 9999), pts: undefined }, true)}>Mezclar</button>
        </div>
      </section>

      {glow && (
        <section className="group">
          <h4>Iluminación del borde</h4>
          <div className="pills" style={{ marginBottom: 10 }}>
            <button className={`pill ${!line.edgeGlow ? 'is-active' : ''}`} onClick={() => patch({ edgeGlow: false }, true)}>Relleno degradado</button>
            <button className={`pill ${line.edgeGlow ? 'is-active' : ''}`} onClick={() => patch({ edgeGlow: true }, true)}>Brillo de borde</button>
          </div>
          {line.edgeGlow && (
            <div className="sliders">
              {s('Ancho del brillo', 'edgeWidth', 0, 100, '%', 36)}
              {s('Intensidad', 'edgeStrength', 0, 150, '%', 100)}
              {s('Ángulo de luz', 'edgeAngle', -180, 180, '°', 90)}
            </div>
          )}
        </section>
      )}

      <section className="group">
        <h4>{glow ? 'Forma' : 'Línea'} {i + 1}</h4>
        <div className="sliders">
          {(!closed || line.form === 'flower') && s(line.form === 'flower' ? 'Pétalos' : 'Vueltas', 'turns', line.form === 'flower' ? 3 : 1, 8)}
          {line.form !== 'circle' && line.form !== 'ellipse' && s('Curvatura', 'curl', 0, 100, '%')}
          {s('Amplitud', 'amp', 0, 100, '%')}
          {!closed && s('Grosor', 'width', 4, 100, '%')}
          {!closed && s('Afinado', 'taper', 0, 100, '%')}
          {s('Vaivén', 'sway', 0, 100, '%')}
          {!closed && !glow && s('Volumen', 'body', 0, 100, '%')}
          {s('Sombra', 'shadow', 0, 100, '%')}
          {s('Desenfoque', 'blur', 0, 100, '%')}
          {s('Desfase', 'shift', 0, 100, '%')}
          {s('Rango', 'span', 5, 100, '%', 100)}
          {s('Tamaño', 'scale', 20, 220, '%')}
          {s('Horizontal', 'x', -20, 120, '%')}
          {s('Vertical', 'y', -20, 120, '%')}
          {s('Rotación', 'rotate', -180, 180, '°')}
        </div>
        <div className="spot-actions" style={{ marginTop: 10 }}>
          <button className="pill-dark" onClick={() => patch({ reverse: !line.reverse }, true)}>{line.reverse ? 'Mezcla invertida' : 'Invertir mezcla'}</button>
        </div>
      </section>
    </>
  );
}
