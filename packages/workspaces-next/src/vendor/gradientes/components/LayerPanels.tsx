// @ts-nocheck
import { DEFAULT_IMAGE, DEFAULT_TEXT, FONTS, type GradientState, type ImageLayer, type TextLayer } from '../lib/types';
import { Slider } from './ui';

interface Props {
  state: GradientState;
  onLive: (s: GradientState) => void;
  onChange: (s: GradientState) => void;
  onCommit: () => void;
}

export function TextPanel({ state, onLive, onChange, onCommit }: Props) {
  const t = state.text;
  const live = (patch: Partial<TextLayer>) => onLive({ ...state, text: { ...t, ...patch } });
  const set = (patch: Partial<TextLayer>) => onChange({ ...state, text: { ...t, ...patch } });

  return (
    <>
      <section className="group">
        <h4>Texto</h4>
        <textarea
          className="text-input"
          rows={3}
          placeholder="Escribe un título…"
          value={t.content}
          onChange={(e) => live({ content: e.target.value })}
          onBlur={onCommit}
        />
        <p className="hint" style={{ marginTop: 8 }}>Arrastra el texto sobre el lienzo para ubicarlo.</p>
      </section>

      <section className="group">
        <h4>Tipografía</h4>
        <div className="font-grid">
          {FONTS.map((f) => (
            <button key={f} className={`font-chip ${f === t.font ? 'is-active' : ''}`} style={{ fontFamily: `"${f}"` }} onClick={() => set({ font: f })}>
              {f}
            </button>
          ))}
        </div>
        <div className="text-tools">
          <label className="swatch" style={{ background: t.color }} title="Color del texto">
            <input type="color" aria-label="Color del texto" value={t.color.toLowerCase()} onChange={(e) => live({ color: e.target.value.toUpperCase() })} onBlur={onCommit} />
          </label>
          <div className="pills pills-box">
            <button className={`pill ${t.bold ? 'is-active' : ''}`} onClick={() => set({ bold: !t.bold })} aria-label="Negrita"><b>B</b></button>
            <button className={`pill ${t.italic ? 'is-active' : ''}`} onClick={() => set({ italic: !t.italic })} aria-label="Cursiva"><i>I</i></button>
          </div>
          <div className="pills pills-box">
            {(['left', 'center', 'right'] as const).map((a) => (
              <button key={a} className={`pill ${t.align === a ? 'is-active' : ''}`} onClick={() => set({ align: a })} aria-label={{ left: 'Izquierda', center: 'Centro', right: 'Derecha' }[a]}>
                {{ left: '⇤', center: '↔', right: '⇥' }[a]}
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className="group">
        <h4>Ajustes</h4>
        <div className="sliders">
        <Slider label="Tamaño" value={t.size} min={2} max={22} step={0.5} onLive={(v) => live({ size: v })} onCommit={onCommit} />
        <Slider label="Espaciado" value={t.spacing} min={-0.05} max={0.4} step={0.01} onLive={(v) => live({ spacing: v })} onCommit={onCommit} />
        <Slider label="Interlínea" value={t.lineHeight} min={0.8} max={2.4} step={0.05} onLive={(v) => live({ lineHeight: v })} onCommit={onCommit} />
        <Slider label="Rotación" value={t.rotate} min={-180} max={180} unit="°" onLive={(v) => live({ rotate: v })} onCommit={onCommit} />
        <Slider label="Sombra" value={t.shadow} min={0} max={100} unit="%" onLive={(v) => live({ shadow: v })} onCommit={onCommit} />
        <Slider label="Desenfoque" value={t.blur} min={0} max={100} unit="%" onLive={(v) => live({ blur: v })} onCommit={onCommit} />
        </div>
        <div className="spot-actions"><button className="pill-dark" onClick={() => set({ ...DEFAULT_TEXT, content: t.content })}>Restablecer estilo</button></div>
      </section>
    </>
  );
}

export function ImagePanel({ state, onLive, onChange, onCommit }: Props) {
  const img = state.image;
  const live = (patch: Partial<ImageLayer>) => onLive({ ...state, image: { ...img, ...patch } });
  const set = (patch: Partial<ImageLayer>) => onChange({ ...state, image: { ...img, ...patch } });

  const load = (file: File | undefined) => {
    if (!file || !file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = () => set({ src: reader.result as string });
    reader.readAsDataURL(file);
  };

  return (
    <>
      <section className="group">
        <h4>Imagen o logo</h4>
        <label
          className={`dropzone ${img.src ? 'has-image' : ''}`}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => { e.preventDefault(); load(e.dataTransfer.files[0]); }}
        >
          {img.src ? <img src={img.src} alt="" /> : <span>Suelta una imagen aquí o haz clic para elegir</span>}
          <input type="file" accept="image/*" onChange={(e) => { load(e.target.files?.[0]); e.target.value = ''; }} />
        </label>
        {img.src && (
          <div className="spot-actions" style={{ marginTop: 10 }}>
            <button className="pill-dark" onClick={() => set({ src: null })}>Quitar</button>
            <button className="pill-dark" onClick={() => set({ ...DEFAULT_IMAGE, src: img.src })}>Restablecer</button>
          </div>
        )}
        <p className="hint">Arrastra la imagen sobre el lienzo para ubicarla.</p>
      </section>

      {img.src && (
        <section className="group">
          <h4>Ajustes</h4>
          <div className="sliders">
          <Slider label="Tamaño" value={img.size} min={4} max={90} unit="%" onLive={(v) => live({ size: v })} onCommit={onCommit} />
          <Slider label="Rotación" value={img.rotate} min={-180} max={180} unit="°" onLive={(v) => live({ rotate: v })} onCommit={onCommit} />
          <Slider label="Redondeo" value={img.round} min={0} max={100} unit="%" onLive={(v) => live({ round: v })} onCommit={onCommit} />
          <Slider label="Opacidad" value={img.opacity} min={0} max={100} unit="%" onLive={(v) => live({ opacity: v })} onCommit={onCommit} />
          <Slider label="Sombra" value={img.shadow} min={0} max={100} unit="%" onLive={(v) => live({ shadow: v })} onCommit={onCommit} />
          </div>
        </section>
      )}
    </>
  );
}
