import type { TabBackground, Workspace } from "@/api/types";
import { TAB_SOLID_SWATCHES } from "@/components/settings/appearance/appearance-constants";
import { EMBER_PRESETS } from "@/components/settings/tabs-ember/tabs-ember-fields";
import "@/styles/tabs-ember-section.css";
import { PRESETS } from "@/vendor/gradientes/lib/presets";
import { TYPES, type GradientType } from "@/vendor/gradientes/lib/types";

const SOURCES = [
  { id: "general", label: "Como en Ajustes → Pestañas" },
  { id: "ember", label: "Glyph Ember" },
  { id: "gradient", label: "Gradientes" },
  { id: "solid", label: "Color sólido" },
];
const GRADIENT_TYPES = (Object.keys(TYPES) as GradientType[]).filter((type) => (PRESETS[type] ?? []).length).map((type) => ({ id: type, label: TYPES[type].label }));

// A native select: the dialog's columns scroll, and a floating menu inside them would be cut off.
const Select = ({ label, options, value, onChange }: { label: string; options: { id: string; label: string }[]; value: string; onChange: (value: string) => void }) => (
  <select className="wss-select" aria-label={label} value={value} onChange={(event) => onChange(event.target.value)}>
    {options.map((option) => (
      <option key={option.id} value={option.id}>
        {option.label}
      </option>
    ))}
  </select>
);

// The workspace's own background for its session tab: by default it follows Ajustes → Pestañas; here it can have its
// own Glyph Ember style or Gradientes preset, so each project's tab looks like itself.
export const TabBackgroundCard = ({ workspace, onSave }: { workspace: Workspace; onSave: (tabBackground: TabBackground | null) => void }) => {
  const current = workspace.tabBackground ?? null;
  const source = current?.source ?? "general";
  const gradientType = current?.gradientType || "AURORA";
  const gradientPresets = (PRESETS[gradientType as GradientType] ?? []).map((preset) => ({ id: preset.name, label: preset.name }));
  const save = (changes: Partial<TabBackground>) => {
    const base: TabBackground = current ?? { source: "ember", preset: "spirit", gradientType: "AURORA", gradientPreset: "" };
    onSave({ ...base, ...changes });
  };
  return (
    <section className="wss-card">
      <span className="wss-card-title">
        Fondo de su pestaña <span className="label-hint">solo para este workspace</span>
      </span>
      <div className="wss-row-pick">
        <Select label="Fondo de su pestaña" options={SOURCES} value={source} onChange={(value) => (value === "general" ? onSave(null) : save({ source: value as TabBackground["source"] }))} />
        {source === "ember" ? (
          <Select label="Estilo" options={EMBER_PRESETS.map(([id, label]) => ({ id, label }))} value={current?.preset || "spirit"} onChange={(value) => save({ preset: value })} />
        ) : null}
        {source === "solid" ? (
          <span className="tabs-ember-swatches">
            {TAB_SOLID_SWATCHES.map((color) => (
              <button key={color} type="button" className="tabs-ember-swatch" aria-label={`Color ${color}`} aria-pressed={color === (current?.color || "#7B3DFF")} style={{ background: color }} onClick={() => save({ color })} />
            ))}
            <input type="color" className="wss-color-input" aria-label="Otro color" value={(current?.color || "#7B3DFF").toLowerCase()} onChange={(event) => save({ color: event.target.value.toUpperCase() })} />
          </span>
        ) : null}
        {source === "gradient" ? (
          <>
            <Select label="Tipo" options={GRADIENT_TYPES} value={gradientType} onChange={(value) => save({ gradientType: value, gradientPreset: "" })} />
            <Select label="Preset" options={gradientPresets} value={current?.gradientPreset || gradientPresets[0]?.id || ""} onChange={(value) => save({ gradientPreset: value })} />
          </>
        ) : null}
      </div>
    </section>
  );
};
