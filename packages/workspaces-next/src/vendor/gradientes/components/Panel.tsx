// @ts-nocheck
import { useState } from 'react';
import { evenStops } from '../lib/color';
import { PRESETS, stateFromPreset } from '../lib/presets';
import { CATEGORIES, TYPES, pointsFor, type Control, type Frame, type GradientState, type GradientType } from '../lib/types';
import { ColorStops } from './ColorStops';
import { FormsPanel } from './FormsPanel';
import { LinesPanel } from './LinesPanel';
import { ImagePanel, TextPanel } from './LayerPanels';
import { Slider } from './ui';

interface Props {
  state: GradientState;
  /** Cambio en vivo (sin entrada en el historial). */
  onLive: (s: GradientState) => void;
  /** Cambio confirmado (con entrada en el historial). */
  onChange: (s: GradientState) => void;
  onCommit: () => void;
  onShuffle: () => void;
  onResetPoints: () => void;
  pointsMoved: boolean;
  tab: Tab;
  onTab: (t: Tab) => void;
  onTour: () => void;
  frame: Frame;
  onFrame: (f: Frame) => void;
  selected: number;
  onSelect: (i: number) => void;
}

export type Tab = 'design' | 'text' | 'image';
const TABS: { id: Tab; label: string }[] = [
  { id: 'design', label: 'Diseño' },
  { id: 'text', label: 'Texto' },
  { id: 'image', label: 'Imagen' },
];
const FRAMES: Frame[] = ['fit', '1:1', '4:5', '9:16', '16:9'];

const icon = (d: React.ReactNode) => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{d}</svg>
);
const CATEGORY_ICONS: Record<string, React.ReactNode> = {
  popular: icon(<path d="M12 3.5l2.6 5.3 5.9.9-4.25 4.1 1 5.8L12 16.9l-5.25 2.7 1-5.8L3.5 9.7l5.9-.9z" />),
  fields: icon(<><path d="M12 3.5c3.6 4.4 6 7.8 6 11a6 6 0 0 1-12 0c0-3.2 2.4-6.6 6-11z" /><path d="M12 9v11" /></>),
  scenes: icon(<><path d="M2.5 19l6.5-10 4.5 7" /><path d="M11 19l4.5-6.5L21.5 19z" /></>),
  strips: icon(<path d="M5 7h14M5 12h14M5 17h14" />),
  objects: icon(<><path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z" /><path d="M4 7.5l8 4.5 8-4.5M12 12v9" /></>),
};

function Segmented({ control, value, onChange }: { control: Control; value: number; onChange: (v: number) => void }) {
  return (
    <div className="slider">
      <span className="slider-label">{control.label}</span>
      <div className="pills">
        {control.options!.map((o) => (
          <button key={o.value} className={`pill ${o.value === value ? 'is-active' : ''}`} onClick={() => onChange(o.value)}>
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}

/** Disco tipo pastel con los colores del preset en sectores iguales. */
function presetDisc(colors: string[]) {
  const step = 100 / colors.length;
  return `conic-gradient(from -90deg, ${colors.map((c, i) => `${c} ${i * step}% ${(i + 1) * step}%`).join(', ')})`;
}

export function Panel(props: Props) {
  const { state, onLive, onChange, onCommit, onShuffle, onResetPoints, pointsMoved, tab, onTab, onTour, frame, onFrame, selected, onSelect } = props;
  const def = TYPES[state.type];
  const [category, setCategory] = useState(() => (CATEGORIES[0].types.includes(state.type) ? CATEGORIES[0].id : CATEGORIES.find((c) => c.types.includes(state.type))!.id));
  // Si el tipo cambia desde afuera (Sorpréndeme, deshacer, galería), se muestra su categoría.
  const [seenType, setSeenType] = useState(state.type);
  if (seenType !== state.type) {
    setSeenType(state.type);
    if (!CATEGORIES.find((c) => c.id === category)!.types.includes(state.type)) {
      setCategory((CATEGORIES.find((c) => c.types.includes(state.type)) ?? CATEGORIES[0]).id);
    }
  }
  const cat = CATEGORIES.find((c) => c.id === category)!;
  const unit = (c: Control) => (c.min === 0 && c.max === 100 ? '%' : c.key === 'angle' || c.key === 'light' || c.key === 'tilt' ? '°' : '');

  const setType = (type: GradientType) => {
    if (type === state.type) return;
    onChange(stateFromPreset(type, { name: state.name, colors: state.colors, stops: state.stops }, state));
  };

  const setParam = (key: string, v: number, commit = false) => {
    const next = { ...state, params: { ...state.params, [key]: v } };
    (commit ? onChange : onLive)(next);
  };

  return (
    <aside className="panel">
      <div className="pills panel-tabs" role="tablist">
        {TABS.map((t) => (
          <button key={t.id} role="tab" aria-selected={t.id === tab} className={`pill ${t.id === tab ? 'is-active' : ''}`} onClick={() => onTab(t.id)}>{t.label}</button>
        ))}
      </div>

      {tab !== 'design' ? (
        <div className="panel-body" key={tab}>
          {tab === 'text' ? <TextPanel state={state} onLive={onLive} onChange={onChange} onCommit={onCommit} /> : <ImagePanel state={state} onLive={onLive} onChange={onChange} onCommit={onCommit} />}
        </div>
      ) : (
        <div className="panel-body" key="design">
          <section className="group">
            <div className="group-head">
              <h4>Tipo</h4>
              <button className="pill-outline" onClick={onTour}>
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" aria-hidden="true"><path d="M7 4.5l12 7.5-12 7.5z" /></svg>
                Cómo funciona
              </button>
            </div>
            <div className="type-box">
              <div className="pills type-cats">
                {CATEGORIES.map((c) => (
                  <button key={c.id} className={`pill ${c.id === category ? 'is-active' : ''}`} onClick={() => setCategory(c.id)} title={c.label} aria-label={c.label}>
                    <span>{CATEGORY_ICONS[c.id]}</span>
                    {c.id === category && <span className="cat-name">{c.label}</span>}
                  </button>
                ))}
              </div>
              <div className="type-divider" />
              <div className={`pills type-grid ${category === 'popular' || category === 'fields' ? '' : 'is-wide'}`}>
                {cat.types.map((t) => (
                  <button key={t} className={`pill ${t === state.type ? 'is-active' : ''}`} onClick={() => setType(t)}>{TYPES[t].label}</button>
                ))}
              </div>
            </div>
          </section>

          {def.draggable && (
            <section className="group">
              <h4>Puntos de color</h4>
              <div className="spot-actions">
                <button className="pill-dark" onClick={onShuffle}>Mezclar</button>
                <button className="pill-dark" onClick={onResetPoints} disabled={!pointsMoved}>Restablecer</button>
                <p className="hint">Arrastra los anillos sobre el lienzo. Cada anillo fija su color en ese lugar.</p>
              </div>
            </section>
          )}

          {state.type === 'FORMS' ? (
            <FormsPanel state={state} onLive={onLive} onChange={onChange} onCommit={onCommit} />
          ) : state.type === 'LINES' || state.type === 'GLOW' ? (
            <>
              <LinesPanel state={state} onLive={onLive} onChange={onChange} onCommit={onCommit} />
              {state.speed !== undefined && (state.lines ?? []).some((l) => l.sway > 0) && (
                <section className="group">
                  <div className="sliders">
                    <Slider label="Velocidad" value={state.speed} min={0} max={100} unit="%" onLive={(v) => onLive({ ...state, speed: v })} onCommit={onCommit} />
                  </div>
                </section>
              )}
            </>
          ) : (
          <>
          <section className="group">
            <h4>Presets <span className="h4-note">de {def.label.toLowerCase()}</span></h4>
            <div className="presets">
              {PRESETS[state.type].map((p) => (
                <button key={p.name} className={`preset ${p.name === state.name ? 'is-active' : ''}`} onClick={() => onChange(stateFromPreset(state.type, p, state))}>
                  <i className="preset-disc" style={{ background: presetDisc(p.colors) }} />
                  <span className="preset-name">{p.name}</span>
                </button>
              ))}
            </div>
          </section>

          <section className="group">
            <h4>Campo</h4>
            <div className="sliders">
              {def.controls.map((c) =>
                c.options ? (
                  <Segmented key={c.key} control={c} value={state.params[c.key] ?? 0} onChange={(v) => setParam(c.key, v, true)} />
                ) : (
                  <Slider key={c.key} label={c.label} value={state.params[c.key] ?? 0} min={c.min} max={c.max} step={c.step} unit={unit(c)} onLive={(v) => setParam(c.key, v)} onCommit={onCommit} />
                ),
              )}
              {def.animated && <Slider label="Velocidad" value={state.speed} min={0} max={100} unit="%" onLive={(v) => onLive({ ...state, speed: v })} onCommit={onCommit} />}
            </div>
          </section>
          </>
          )}

          <section className="group">
            <h4>{state.type === 'FORMS' ? 'Ajustar colores' : 'Colores'} <span className="h4-count">{state.colors.length}</span></h4>
            <ColorStops
              colors={state.colors}
              selected={selected}
              onSelect={onSelect}
              onLive={(colors) => onLive({ ...state, colors })}
              onChange={(colors, order) =>
                onChange({
                  ...state,
                  colors,
                  points: order ? order.map((j) => state.points[j] ?? [0.5, 0.5]) : pointsFor(colors.length, state.points),
                  stops: colors.length === state.colors.length ? state.stops : evenStops(colors.length),
                })
              }
              onCommit={onCommit}
            />
          </section>

          <section className="group">
            <h4>Acabado</h4>
            <div className="sliders">
              <Slider label="Suavizado" value={state.soften} min={0} max={80} onLive={(v) => onLive({ ...state, soften: v })} onCommit={onCommit} />
              <Slider label="Grano" value={state.grain} min={0} max={100} unit="%" onLive={(v) => onLive({ ...state, grain: v })} onCommit={onCommit} />
            </div>
          </section>

          <section className="group">
            <h4>Formato</h4>
            <div className="pills">
              {FRAMES.map((f) => (
                <button key={f} className={`pill ${f === frame ? 'is-active' : ''}`} onClick={() => onFrame(f)}>{f === 'fit' ? 'Libre' : f}</button>
              ))}
            </div>
          </section>
        </div>
      )}
    </aside>
  );
}
