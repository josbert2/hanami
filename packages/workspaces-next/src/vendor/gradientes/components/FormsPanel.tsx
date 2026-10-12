// @ts-nocheck
import { useMemo } from 'react';
import { luminance } from '../lib/color';
import { applyTexts, stateFromPreset, PRESETS } from '../lib/presets';
import { BACKDROPS, COLORWAYS, SILHOUETTES, formTitle } from '../lib/shapes';
import { TYPES, type GradientState } from '../lib/types';
import { Slider } from './ui';

interface Props {
  state: GradientState;
  onLive: (s: GradientState) => void;
  onChange: (s: GradientState) => void;
  onCommit: () => void;
}

const contrast = (a: string, b: string) => {
  const x = luminance(a), y = luminance(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
};
const inkFor = (bg: string) => (contrast(bg, '#2A2622') >= contrast(bg, '#FBF8F3') ? '#2A2622' : '#FBF8F3');

/** Ícono de la silueta, encuadrado en un cuadrado un poco más grande que la forma. */
function ShapeIcon({ index }: { index: number }) {
  const s = SILHOUETTES[index];
  const side = Math.max(s.w, s.h) * 1.08;
  return (
    <svg viewBox={`${(s.w - side) / 2} ${(s.h - side) / 2} ${side} ${side}`} aria-hidden="true">
      <path d={s.path} fillRule="evenodd" />
    </svg>
  );
}

export function FormsPanel({ state, onLive, onChange, onCommit }: Props) {
  const p = state.params;
  const current = Math.round(p.shape ?? 0);
  const shapeKey = state.colors.slice(1).join();
  const activeWay = COLORWAYS.find((c) => c.stops.slice(1).join() === shapeKey);
  const treatment = useMemo(() => TYPES.FORMS.controls.slice(0, 5), []);
  const placement = useMemo(() => TYPES.FORMS.controls.slice(5), []);

  // Elegir una silueta aplica su póster completo: colores, forma, acabado y título.
  const pickShape = (i: number) => {
    const s = SILHOUETTES[i];
    const next = stateFromPreset('FORMS', PRESETS.FORMS[i], state);
    onChange(applyTexts(next, [{
      content: s.title.content, x: s.title.x / 100, y: s.title.y / 100, size: s.title.size, align: s.title.align,
      rotate: s.title.rotate, font: 'Instrument Serif', color: s.ink, lineHeight: 0.84, spacing: -0.025,
    }]));
  };

  // Una combinación cambia el fondo y los colores de la forma, no la forma.
  const pickColorway = (i: number) => {
    const c = COLORWAYS[i];
    onChange({ ...state, colors: [...c.stops], stops: c.stops.slice(1).map((_, k) => (k + 1) / c.stops.length), text: { ...state.text, color: c.ink } });
  };

  const setBackdrop = (hex: string, commit = true) => {
    const next = { ...state, colors: [hex.toUpperCase(), ...state.colors.slice(1)], text: { ...state.text, color: inkFor(hex) } };
    (commit ? onChange : onLive)(next);
  };

  const setParam = (key: string, v: number) => onLive({ ...state, params: { ...state.params, [key]: v } });
  const unit = (k: string) => (k === 'skew' || k === 'rotate' ? '°' : '%');

  return (
    <>
      <section className="group">
        <h4>Siluetas <span className="h4-note">del set SVG</span></h4>
        <div className="shape-picker">
          {SILHOUETTES.map((s, i) => (
            <button key={s.id} className={`shape-chip ${i === current ? 'is-active' : ''}`} title={formTitle(s)} aria-label={formTitle(s)} onClick={() => pickShape(i)}>
              <ShapeIcon index={i} />
            </button>
          ))}
        </div>
      </section>

      <section className="group">
        <div className="group-head">
          <h4>Combinaciones</h4>
          <span className="h4-count">{COLORWAYS.length}</span>
        </div>
        <div className="shape-colorways">
          {COLORWAYS.map((c, i) => {
            const cols = c.stops.slice(1);
            const step = 100 / cols.length;
            const on = activeWay?.id === c.id;
            return (
              <button
                key={c.id}
                className={`shape-colorway ${on ? 'is-active' : ''}`}
                style={{ ['--tint' as string]: c.stops[2] }}
                onClick={() => pickColorway(i)}
              >
                <span className="shape-colorway-swatch" style={{ background: `linear-gradient(90deg, ${cols.map((x, k) => `${x} ${k * step}% ${(k + 1) * step}%`).join(', ')})` }} />
                <span className="shape-colorway-name">{c.name}</span>
              </button>
            );
          })}
        </div>
        <p className="hint">Cada combinación cambia los colores de la forma, el papel y el título a la vez.</p>
      </section>

      <section className="group">
        <div className="group-head">
          <h4>Fondo</h4>
          {activeWay && activeWay.stops[0] !== state.colors[0] && (
            <button className="pill-outline" onClick={() => setBackdrop(activeWay.stops[0])}>Igualar al set</button>
          )}
        </div>
        <div className="backdrops">
          {BACKDROPS.map((b) => (
            <button key={b.hex} className={`backdrop-dot ${b.hex === state.colors[0] ? 'is-active' : ''}`} title={b.name} aria-label={b.name} style={{ background: b.hex }} onClick={() => setBackdrop(b.hex)} />
          ))}
          <label className="backdrop-dot backdrop-custom" title="Color personalizado">
            <span aria-hidden="true">+</span>
            <input type="color" aria-label="Fondo personalizado" value={state.colors[0].toLowerCase()} onChange={(e) => setBackdrop(e.target.value, false)} onBlur={onCommit} />
          </label>
        </div>
        <div className="backdrop-row">
          <span>Fondo</span>
          <code>{state.colors[0]}</code>
        </div>
      </section>

      <section className="group">
        <h4>Tratamiento de la forma</h4>
        <div className="sliders">
          {treatment.map((c) => (
            <Slider key={c.key} label={c.label} value={p[c.key] ?? 0} min={c.min} max={c.max} unit={unit(c.key)} onLive={(v) => setParam(c.key, v)} onCommit={onCommit} />
          ))}
        </div>
      </section>

      <section className="group">
        <div className="group-head">
          <h4>Ubicación</h4>
          <div className="spot-actions" style={{ flexWrap: 'nowrap' }}>
            <button className="pill-dark" onClick={() => onChange({ ...state, params: { ...p, x: 50, y: 50, size: 72, rotate: 0, stretchX: 100, stretchY: 100, skew: 0 } })}>Ajustar</button>
            <button className="pill-dark" onClick={() => onChange({ ...state, params: { ...p, x: 50, y: 50, size: 145, rotate: 0, stretchX: 100, stretchY: 100, skew: 0 } })}>Llenar</button>
            <button className="pill-dark" onClick={() => onChange({ ...state, params: { ...p, ...SILHOUETTES[current].form } })}>Restablecer</button>
          </div>
        </div>
        <div className="sliders">
          {placement.map((c) => (
            <Slider key={c.key} label={c.label} value={p[c.key] ?? 0} min={c.min} max={c.max} unit={unit(c.key)} onLive={(v) => setParam(c.key, v)} onCommit={onCommit} />
          ))}
        </div>
      </section>
    </>
  );
}
