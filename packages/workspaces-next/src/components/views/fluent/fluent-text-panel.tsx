import { FLUENT_TEXT_FONTS } from "./fluent-constants";
import type { FluentText } from "./fluent-text";

interface FluentTextPanelProps {
  text: FluentText;
  onChange: (patch: Partial<FluentText>) => void;
}

const ALIGNS: { id: FluentText["align"]; label: string }[] = [
  { id: "left", label: "Izquierda" },
  { id: "center", label: "Centro" },
  { id: "right", label: "Derecha" },
];

const Slider = ({ label, value, min, max, onChange }: { label: string; value: number; min: number; max: number; onChange: (value: number) => void }) => (
  <label className="fl-slider" style={{ "--fill": `${((value - min) / (max - min)) * 100}%` } as React.CSSProperties}>
    <span>{label}</span>
    <input type="range" min={min} max={max} step={0.5} value={value} onChange={(event) => onChange(Number(event.target.value))} />
    <em>{value}</em>
  </label>
);

// A headline over the gradient: shown on the preview and drawn into the PNG.
export const FluentTextPanel = ({ text, onChange }: FluentTextPanelProps) => (
  <>
    <div className="fl-section">
      <h2 className="fl-heading">Texto</h2>
      <textarea className="fl-textarea" rows={3} placeholder="Escribe un título…" value={text.content} onChange={(event) => onChange({ content: event.target.value })} />
    </div>
    <div className="fl-section">
      <h2 className="fl-heading">Fuente</h2>
      <div className="fl-chips">
        {FLUENT_TEXT_FONTS.map((font) => (
          <button key={font.id} type="button" className="fl-chip" aria-pressed={font.id === text.font} style={{ fontFamily: `"${font.id}"` }} onClick={() => onChange({ font: font.id })}>
            {font.label}
          </button>
        ))}
      </div>
      <div className="fl-chips">
        <button type="button" className="fl-chip" aria-pressed={text.isBold} onClick={() => onChange({ isBold: !text.isBold })}>
          Negrita
        </button>
        {ALIGNS.map((align) => (
          <button key={align.id} type="button" className="fl-chip" aria-pressed={align.id === text.align} onClick={() => onChange({ align: align.id })}>
            {align.label}
          </button>
        ))}
        <input type="color" className="fl-chip-color" value={text.color} aria-label="Color del texto" onChange={(event) => onChange({ color: event.target.value })} />
      </div>
    </div>
    <div className="fl-section">
      <h2 className="fl-heading">Ubicación</h2>
      <Slider label="Tamaño" value={text.sizePercent} min={2} max={20} onChange={(value) => onChange({ sizePercent: value })} />
      <Slider label="Altura" value={text.yPercent} min={5} max={95} onChange={(value) => onChange({ yPercent: value })} />
    </div>
  </>
);
