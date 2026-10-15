import { useEffect, useState } from "react";
import { configColors, configFlag, configNumber, configText, type CompanionEffect, type EffectConfig, type EffectField } from "@/components/island/companion-effects";
import { RangeInput } from "@/components/settings/appearance/range-input";
import { rangeFill } from "@/components/settings/appearance/utils/range-fill";

interface EffectConfigPanelProps {
  effect: CompanionEffect;
  config: EffectConfig;
  presetId: string;
  onChange: (changes: EffectConfig) => void;
  onPreset: (id: string) => void;
}

const HEX = /^#[0-9a-f]{6}$/i;

// As many decimals as the step has, so 0.05 shows 0.35 and 1 shows 6.
const formatValue = (value: number, step: number) => value.toFixed(step >= 1 ? 0 : (String(step).split(".")[1]?.length ?? 2));

// A hex field that only saves once what is typed is a full color, and follows the swatch when it changes.
const HexInput = ({ value, label, onValue }: { value: string; label: string; onValue: (value: string) => void }) => {
  const [draft, setDraft] = useState(value);
  useEffect(() => setDraft(value), [value]);
  return (
    <input
      type="text"
      className="effect-hex"
      value={draft}
      maxLength={7}
      spellCheck={false}
      aria-label={label}
      onChange={(event) => {
        const next = event.target.value.startsWith("#") ? event.target.value : `#${event.target.value}`;
        setDraft(next);
        if (HEX.test(next)) onValue(next.toUpperCase());
      }}
      onBlur={() => setDraft(value)}
    />
  );
};

const ColorSwatch = ({ value, label, onValue }: { value: string; label: string; onValue: (value: string) => void }) => (
  <span className="effect-color">
    <label style={{ background: value }}>
      <input type="color" value={value.toLowerCase()} aria-label={label} onChange={(event) => onValue(event.target.value.toUpperCase())} />
    </label>
    <HexInput value={value} label={`${label} en hex`} onValue={onValue} />
  </span>
);

// Ajustes → Cerebro de Mochi → one effect's tab: its presets and every control in its schema, as a dense grid of rows
// (label on the left, value on the right; sliders fill the row up to their value).
export const EffectConfigPanel = ({ effect, config, presetId, onChange, onPreset }: EffectConfigPanelProps) => {
  const control = (field: EffectField) => {
    const fieldId = `effect-${effect.id}-${field.id}`;
    if (field.type === "range") {
      const value = configNumber(config, field.id);
      return (
        <label key={field.id} className="effect-control is-range" style={{ "--fill": rangeFill(Math.min(field.max, Math.max(field.min, value)), field.min, field.max) }}>
          <span>{field.label}</span>
          <output htmlFor={fieldId}>{formatValue(value, field.step)}</output>
          <RangeInput id={fieldId} min={field.min} max={field.max} step={field.step} value={value} onValue={(next) => onChange({ [field.id]: next })} />
        </label>
      );
    }
    if (field.type === "toggle") {
      const isOn = configFlag(config, field.id);
      return (
        <button key={field.id} type="button" className="effect-control is-toggle" role="switch" aria-checked={isOn} onClick={() => onChange({ [field.id]: !isOn })}>
          <span>{field.label}</span>
          <i aria-hidden="true"></i>
        </button>
      );
    }
    if (field.type === "select") {
      return (
        <label key={field.id} className="effect-control is-select">
          <span>{field.label}</span>
          <select id={fieldId} value={configText(config, field.id)} onChange={(event) => onChange({ [field.id]: event.target.value })}>
            {field.options.map((option) => (
              <option key={option.id} value={option.id}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
      );
    }
    if (field.type === "color") {
      return (
        <div key={field.id} className="effect-control is-color">
          <span>{field.label}</span>
          <ColorSwatch value={configText(config, field.id)} label={field.label} onValue={(next) => onChange({ [field.id]: next })} />
        </div>
      );
    }
    const colors = configColors(config, field.id);
    const setColor = (index: number, next: string) => onChange({ [field.id]: colors.map((current, at) => (at === index ? next : current)) });
    return (
      <div key={field.id} className="effect-control is-colors">
        <span className="effect-colors-head">
          <span>{field.label}</span>
          <span className="effect-colors-count">
            <button type="button" aria-label="Quitar un color" disabled={colors.length <= field.min} onClick={() => onChange({ [field.id]: colors.slice(0, -1) })}>
              −
            </button>
            <button type="button" aria-label="Agregar un color" disabled={colors.length >= field.max} onClick={() => onChange({ [field.id]: [...colors, colors.at(-1) ?? "#FFFFFF"] })}>
              +
            </button>
          </span>
        </span>
        <span className="effect-colors">
          {colors.map((color, index) => (
            <ColorSwatch key={index} value={color} label={`${field.label} ${index + 1}`} onValue={(next) => setColor(index, next)} />
          ))}
        </span>
      </div>
    );
  };

  return (
    <div className="effect-config" role="tabpanel" id={`effect-panel-${effect.id}`} aria-labelledby={`effect-tab-${effect.id}`}>
      <div className="mochi-companion-presets" role="radiogroup" aria-label={`Preset de ${effect.label}`}>
        {effect.presets.map((preset) => (
          <button key={preset.id} type="button" role="radio" aria-checked={presetId === preset.id} onClick={() => onPreset(preset.id)}>
            <span className="effect-preset-dots" aria-hidden="true">
              {preset.swatch.map((color) => (
                <i key={color} style={{ background: color, color }}></i>
              ))}
            </span>
            {preset.label}
          </button>
        ))}
      </div>
      <div className="effect-config-grid">{effect.fields.map(control)}</div>
    </div>
  );
};
