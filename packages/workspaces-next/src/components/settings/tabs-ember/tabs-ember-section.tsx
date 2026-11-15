import { CLOSE_X_PATHS } from "@/components/icons/close-x";
import { useEffect, useRef, useState } from "react";
import { useShallow } from "zustand/react/shallow";
import { AppearancePicker } from "@/components/settings/appearance/appearance-picker";
import { APPEARANCE_DEFAULTS, TAB_BAR_SWATCHES, TAB_FINISH_STYLES, TAB_SOLID_SWATCHES } from "@/components/settings/appearance/appearance-constants";
import { appearanceNumber, appearanceText, useAppearanceStore } from "@/components/settings/appearance/appearance-store";
import { RangeInput } from "@/components/settings/appearance/range-input";
import { SettingsRowText } from "@/components/settings/appearance/settings-row-text";
import { SwitchButton } from "@/components/settings/appearance/switch-button";
import { GradientCanvas } from "@/components/thread/gradient-tab-canvas";
import { gradientCss, TabStripEmber } from "@/components/thread/tab-strip-ember";
import { PRESETS } from "@/vendor/gradientes/lib/presets";
import { TYPES, type GradientType } from "@/vendor/gradientes/lib/types";
import "@/styles/session-tabs.css";
import "@/vendor/glyph-ember.js";
import "@/styles/tabs-ember-section.css";
import { EMBER_GROUPS, EMBER_PRESETS, type EmberField, type EmberValue } from "./tabs-ember-fields";
import { readEmberOptions } from "./read-ember-options";
import { TabEffectsPreview } from "./tab-effects-preview";

const GRADIENT_OPTIONS = [
  { id: "none", label: "Sin degradado" },
  { id: "sunset", label: "Atardecer" },
  { id: "ocean", label: "Océano" },
  { id: "aurora", label: "Aurora" },
  { id: "neon", label: "Neón" },
  { id: "fire", label: "Fuego" },
  { id: "pastel", label: "Pastel" },
  { id: "custom", label: "Mis colores" },
];
const BLEND_OPTIONS = [
  { id: "color", label: "Color" },
  { id: "overlay", label: "Superposición" },
  { id: "soft-light", label: "Luz suave" },
  { id: "screen", label: "Trama" },
  { id: "multiply", label: "Multiplicar" },
  { id: "hue", label: "Tono" },
];

const COVER_OPTIONS = [
  { id: "none", label: "Sin cubierta" },
  { id: "fade", label: "Degradado" },
  { id: "glass", label: "Vidrio" },
  { id: "glass-fade", label: "Vidrio con degradado" },
];

const GRADIENT_TYPES = (Object.keys(TYPES) as GradientType[]).filter((type) => (PRESETS[type] ?? []).length).map((type) => ({ id: type, label: TYPES[type].label }));
const UNDO_MERGE_MS = 700;
const UNDO_LIMIT = 60;

const formatRange = (field: EmberField, value: number) => (field.unit ? `${value}${field.unit}` : value.toFixed(2));

// A preset's thumbnail: one still frame, drawn once.
const PresetPreview = ({ preset }: { preset: string }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = canvasRef.current;
    const api = window.GlyphEmber;
    if (!canvas || !api || preset === "off") return;
    const instance = api.crear(canvas, { ...api.BASE, ...(api.PRESETS[preset] ?? {}), glyphSize: 8, still: true, interactive: false, snuff: false, clickStoke: false });
    return () => instance.destroy();
  }, [preset]);
  return preset === "off" ? <span className="tabs-ember-preview is-off">Sin fondo</span> : <canvas ref={canvasRef} className="tabs-ember-preview" aria-hidden="true" />;
};

// A strip of sample tabs like the real one: the active tab draws with the same component the app uses, so the style,
// cover and visibility show exactly as they will.
const TabStripPreview = ({ children }: { children?: React.ReactNode }) => (
  <div className="tabs-ember-strip" aria-label="Vista previa en las pestañas">
    <div className="tabbar-tabs">
      {[
        { title: "Selección de números", isActive: false },
        { title: "App de escritorio", isActive: true },
        { title: "Confirmation response", isActive: false },
      ].map((tab) => (
        <div key={tab.title} className="tabbar-tab" role="presentation" aria-selected={tab.isActive}>
          {tab.isActive ? <TabStripEmber /> : null}
          <span className="tabs-ember-strip-icon" aria-hidden="true" />
          <span className="tabbar-title">{tab.title}</span>
          {tab.isActive ? (
            <span className="tabbar-close" aria-hidden="true">
              <svg fill="none" viewBox="0 0 14 14">
                {CLOSE_X_PATHS}
              </svg>
            </span>
          ) : null}
        </div>
      ))}
    </div>
    {children}
  </div>
);

// The big live preview: exactly what the active tab draws, with the cursor and click interactions working here.
const LivePreview = ({ options }: { options: Record<string, EmberValue> }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const instanceRef = useRef<{ set: (o: Record<string, EmberValue>) => void; destroy: () => void } | null>(null);
  useEffect(() => {
    const canvas = canvasRef.current;
    const api = window.GlyphEmber;
    if (!canvas || !api) return;
    instanceRef.current = api.crear(canvas, options);
    return () => instanceRef.current?.destroy();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => instanceRef.current?.set(options), [options]);
  const blur = useAppearanceStore((state) => Number(state.values.tabsEmberBlur ?? 0));
  return <canvas ref={canvasRef} className="tabs-ember-live" aria-label="Vista previa del fondo" style={{ filter: blur ? `blur(${blur}px)` : undefined }} />;
};

// Ajustes → Pestañas: Glyph Ember inside the active session tab, with every option the original has.
export const TabsEmberSection = () => {
  const { values, setAppearance: applyAppearance } = useAppearanceStore(useShallow((state) => ({ values: state.values, setAppearance: state.setAppearance })));
  // Undo: before each change the previous values of what it touches are kept (a drag on one slider is one step).
  const historyRef = useRef<{ snapshot: Record<string, string | number>; tag: string; at: number }[]>([]);
  const [historySize, setHistorySize] = useState(0);
  const setAppearance = (changes: Record<string, string | number>, tag = Object.keys(changes).sort().join(",")) => {
    const last = historyRef.current.at(-1);
    const now = Date.now();
    if (last && last.tag === tag && now - last.at < UNDO_MERGE_MS) last.at = now;
    else {
      const snapshot = Object.fromEntries(Object.keys(changes).map((key) => [key, values[key] ?? APPEARANCE_DEFAULTS[key as keyof typeof APPEARANCE_DEFAULTS] ?? ""]));
      historyRef.current = [...historyRef.current, { snapshot, tag, at: now }].slice(-UNDO_LIMIT);
      setHistorySize(historyRef.current.length);
    }
    applyAppearance(changes);
  };
  const undo = () => {
    const step = historyRef.current.pop();
    setHistorySize(historyRef.current.length);
    if (step) applyAppearance(step.snapshot);
  };
  const preset = appearanceText(values, "tabsEmber") || "off";
  const opacity = appearanceNumber(values, "tabsEmberOpacity");
  const options = readEmberOptions(values);
  const source = appearanceText(values, "tabsBgSource") || "ember";
  const gradientType = appearanceText(values, "tabsGradientType") || "AURORA";
  const gradientPresetName = appearanceText(values, "tabsGradientPreset");
  const gradientPresets = PRESETS[gradientType as GradientType] ?? [];
  const hasBackground = source === "gradient" || source === "solid" || preset !== "off";
  const solidColor = appearanceText(values, "tabsSolidColor") || "#7B3DFF";
  const barColor = appearanceText(values, "tabsBarColor");
  const gradientName = appearanceText(values, "tabsEmberGradient") || "none";
  const gradientA = appearanceText(values, "tabsEmberGradientA") || "#FF4F9A";
  const gradientB = appearanceText(values, "tabsEmberGradientB") || "#3B9EFF";
  const [copied, setCopied] = useState(false);

  const save = (next: Record<string, EmberValue>, tag?: string) => setAppearance({ tabsEmberOptions: JSON.stringify(next) }, tag);
  const change = (key: string, value: EmberValue) => save({ ...options, [key]: value }, `field:${key}`);
  const presetBase = (): Record<string, EmberValue> => {
    const api = window.GlyphEmber;
    return api ? { ...api.BASE, ...(api.PRESETS[preset] ?? {}) } : {};
  };
  const pickPreset = (id: string) => {
    const api = window.GlyphEmber;
    setAppearance(id !== "off" && api ? { tabsEmber: id, tabsEmberOptions: JSON.stringify({ ...api.BASE, ...(api.PRESETS[id] ?? {}) }) } : { tabsEmber: id });
  };
  const reset = () => {
    const api = window.GlyphEmber;
    if (api) save({ ...api.BASE, ...(api.PRESETS[preset] ?? {}) });
  };
  const copy = async () => {
    await navigator.clipboard.writeText(JSON.stringify(options, null, 2)).catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  };

  const fieldControl = (field: EmberField) => {
    const value = options[field.key];
    if (field.kind === "select")
      return <AppearancePicker id={`ember-${field.key}`} title={field.label} srLabel={field.label} options={(field.options ?? []).map(([id, label]) => ({ id, label }))} value={String(value)} onChange={(next) => change(field.key, next)} />;
    if (field.kind === "color")
      return (
        <label className="tabs-ember-color">
          <span>{String(value).toUpperCase()}</span>
          <input type="color" value={String(value).toLowerCase()} onChange={(event) => change(field.key, event.target.value.toUpperCase())} />
        </label>
      );
    if (field.kind === "bool") return <SwitchButton id={`ember-${field.key}`} label={field.label} isOn={Boolean(value)} onToggle={() => change(field.key, !value)} />;
    return (
      <div className="range-field">
        <output>{formatRange(field, Number(value))}</output>
        <RangeInput id={`ember-${field.key}`} min={field.min ?? 0} max={field.max ?? 1} step={field.step ?? 0.01} value={Number(value)} onValue={(next) => change(field.key, next)} />
      </div>
    );
  };

  return (
    <>
      <div className="settings-card">
        <div className="settings-row">
          <SettingsRowText label="Color de la barra" hint="El negro de la barra de pestañas; la pista alrededor de las pestañas va un tono más oscuro." />
          <span className="tabs-ember-swatches">
            <button type="button" className="tabs-ember-swatch is-theme" aria-label="Color del tema" aria-pressed={!barColor} onClick={() => setAppearance({ tabsBarColor: "" })}>
              Tema
            </button>
            {TAB_BAR_SWATCHES.map((color) => (
              <button key={color} type="button" className="tabs-ember-swatch" aria-label={`Color ${color}`} aria-pressed={color === barColor} style={{ background: color }} onClick={() => setAppearance({ tabsBarColor: color })} />
            ))}
            <label className="tabs-ember-color">
              <input type="color" value={(barColor || "#111114").toLowerCase()} onChange={(event) => setAppearance({ tabsBarColor: event.target.value.toUpperCase() }, "bar-color")} />
            </label>
          </span>
        </div>
      </div>
      {/* Efectos: how the tabs react to their runs (the running beam, and how a finished one shows it). */}
      <div className="settings-card">
        <div className="settings-row">
          <SettingsRowText label="Borde animado de las pestañas" hint="El mismo brillo en cada pestaña según su corrida: tus colores trabajando, dorado si espera permiso, verde cuando terminó (hasta que la abras) y rojo si falló." />
          <SwitchButton id="pref-tabs-beam" label="Borde animado de las pestañas" isOn={values.tabsBeam === "on"} onToggle={() => setAppearance({ tabsBeam: values.tabsBeam === "on" ? "off" : "on" })} />
        </div>
        <div className="settings-row">
          <SettingsRowText label="Pestaña que terminó" hint="Cómo avisa una pestaña que terminó sin que la estés mirando, hasta que la abras: nada, el verde de siempre, el brillo del borde o un degradado fluido que la recorre." />
          <AppearancePicker id="pref-tabs-finish" title="Pestaña que terminó" srLabel="Pestaña que terminó" options={TAB_FINISH_STYLES} value={String(values.tabsFinish ?? "none")} onChange={(value) => setAppearance({ tabsFinish: value })} />
        </div>
        <TabEffectsPreview />
      </div>
      <div className="settings-card tabs-ember-card">
        <div className="settings-row">
          <SettingsRowText label="Fondo de la pestaña activa" hint="Glifos animados (Glyph Ember) o un gradiente animado del estudio Gradientes, detrás del título de la pestaña en la que estás." />
          <div className="island-size" role="radiogroup" aria-label="Fuente del fondo">
            {(
              [
                ["ember", "Glyph Ember"],
                ["gradient", "Gradientes"],
                ["solid", "Color sólido"],
              ] as [string, string][]
            ).map(([id, label]) => (
              <button key={id} type="button" role="radio" aria-checked={source === id} aria-pressed={source === id} onClick={() => setAppearance({ tabsBgSource: id })}>
                {label}
              </button>
            ))}
          </div>
        </div>
        {source === "solid" ? (
          <div className="settings-row">
            <SettingsRowText label="Color" hint="La pestaña activa pintada de este color." />
            <span className="tabs-ember-swatches">
              {TAB_SOLID_SWATCHES.map((color) => (
                <button key={color} type="button" className="tabs-ember-swatch" aria-label={`Color ${color}`} aria-pressed={color === solidColor} style={{ background: color }} onClick={() => setAppearance({ tabsSolidColor: color })} />
              ))}
              <label className="tabs-ember-color">
                <input type="color" value={solidColor.toLowerCase()} onChange={(event) => setAppearance({ tabsSolidColor: event.target.value.toUpperCase() }, "solid-color")} />
              </label>
            </span>
          </div>
        ) : source === "gradient" ? (
          <>
            <div className="settings-row">
              <SettingsRowText label="Tipo" hint="Los tipos del estudio Gradientes." />
              <AppearancePicker id="pref-tabs-gradient-type" title="Tipo" srLabel="Tipo" options={GRADIENT_TYPES} value={gradientType} onChange={(value) => setAppearance({ tabsGradientType: value, tabsGradientPreset: "" })} />
            </div>
            <div className="settings-row is-stacked">
              <div className="tabs-ember-grid" role="radiogroup" aria-label="Preset">
                {gradientPresets.map((item, index) => (
                  <button key={item.name} type="button" role="radio" aria-checked={item.name === gradientPresetName || (!gradientPresetName && index === 0)} className="tabs-ember-option" onClick={() => setAppearance({ tabsGradientPreset: item.name })}>
                    <GradientCanvas type={gradientType} presetName={item.name} still className="tabs-ember-preview" />
                    {item.name}
                  </button>
                ))}
              </div>
            </div>
            <div className="settings-row">
              <SettingsRowText label="Velocidad del gradiente" hint="" />
              <div className="range-field">
                <output>{appearanceNumber(values, "tabsGradientSpeed")}</output>
                <RangeInput id="pref-tabs-gradient-speed" min={0} max={100} step={5} value={appearanceNumber(values, "tabsGradientSpeed")} onValue={(value) => setAppearance({ tabsGradientSpeed: value })} />
              </div>
            </div>
          </>
        ) : (
          <div className="settings-row is-stacked">
            <div className="tabs-ember-grid" role="radiogroup" aria-label="Estilo">
              {[["off", "Sin fondo"] as [string, string], ...EMBER_PRESETS].map(([id, label]) => (
                <button key={id} type="button" role="radio" aria-checked={id === preset} className="tabs-ember-option" onClick={() => pickPreset(id)}>
                  <PresetPreview preset={id} />
                  {label}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
      {hasBackground ? (
        <>
          <div className="tabs-ember-sticky">
            <TabStripPreview>
              <button type="button" className="tabs-ember-undo" disabled={!historySize} title="Deshacer el último cambio" onClick={undo}>
                ↶ Deshacer{historySize ? ` (${historySize})` : ""}
              </button>
            </TabStripPreview>
          </div>
          <div className="settings-card tabs-ember-card">
            <div className="settings-row is-stacked" hidden={source === "gradient"}>
              {source === "ember" ? <LivePreview options={options} /> : null}
              <div className="tabs-ember-actions">
                <button type="button" className="tabs-ember-action" onClick={reset}>
                  Restablecer
                </button>
                <button type="button" className="tabs-ember-action" onClick={() => void copy()}>
                  {copied ? "Copiado" : "Copiar ajustes"}
                </button>
              </div>
            </div>
            <div className="settings-row">
              <SettingsRowText label="Cubierta" hint="Encima de los glifos y debajo del título: un degradado, vidrio esmerilado, o vidrio que se aclara hacia la derecha." />
              <AppearancePicker id="pref-tabs-ember-cover" title="Cubierta" srLabel="Cubierta" options={COVER_OPTIONS} value={appearanceText(values, "tabsEmberCover") || "none"} onChange={(value) => setAppearance({ tabsEmberCover: value })} />
            </div>
            {(appearanceText(values, "tabsEmberCover") || "none") !== "none" ? (
              <div className="settings-row">
                <SettingsRowText label="Fuerza de la cubierta" hint="Más alto: más desenfoque y más calma bajo el título." />
                <div className="range-field">
                  <output>{`${appearanceNumber(values, "tabsEmberCoverStrength")}%`}</output>
                  <RangeInput id="pref-tabs-ember-cover-strength" min={10} max={100} step={5} value={appearanceNumber(values, "tabsEmberCoverStrength")} onValue={(value) => setAppearance({ tabsEmberCoverStrength: value })} />
                </div>
              </div>
            ) : null}
            <div className="settings-row">
              <SettingsRowText label="Desenfoque de los glifos" hint="Difumina toda la capa del efecto: más suave detrás del título." />
              <div className="range-field">
                <output>{`${appearanceNumber(values, "tabsEmberBlur")}px`}</output>
                <RangeInput id="pref-tabs-ember-blur" min={0} max={8} step={0.5} value={appearanceNumber(values, "tabsEmberBlur")} onValue={(value) => setAppearance({ tabsEmberBlur: value })} />
              </div>
            </div>
            <div className="settings-row">
              <SettingsRowText label="Visibilidad en la pestaña" hint="Cuánto se ve sobre la pestaña activa." />
              <div className="range-field">
                <output>{`${opacity}%`}</output>
                <RangeInput id="pref-tabs-ember-opacity" min={20} max={100} step={5} value={opacity} onValue={(value) => setAppearance({ tabsEmberOpacity: value })} />
              </div>
            </div>
          </div>
          <div className="settings-card">
            <div className="tabs-ember-group-title">Degradado</div>
            <div className="settings-row is-stacked">
              <SettingsRowText label="Degradado de color" hint="Tiñe los glifos con un degradado. Elige uno o usa tus dos colores." />
              <div className="tabs-ember-gradients" role="radiogroup" aria-label="Degradado">
                {GRADIENT_OPTIONS.map((option) => (
                  <button
                    key={option.id}
                    type="button"
                    role="radio"
                    aria-checked={option.id === gradientName}
                    className="tabs-ember-gradient"
                    onClick={() => setAppearance({ tabsEmberGradient: option.id })}
                  >
                    <span style={{ backgroundImage: option.id === "none" ? undefined : gradientCss(option.id, gradientA, gradientB, 90) }} data-none={option.id === "none" || undefined} />
                    {option.label}
                  </button>
                ))}
              </div>
            </div>
            {gradientName !== "none" ? (
              <>
                {gradientName === "custom" ? (
                  <div className="settings-row">
                    <SettingsRowText label="Colores" hint="Del primero al segundo." />
                    <span className="tabs-ember-pair">
                      <label className="tabs-ember-color">
                        <input type="color" value={gradientA.toLowerCase()} onChange={(event) => setAppearance({ tabsEmberGradientA: event.target.value.toUpperCase() })} />
                      </label>
                      <label className="tabs-ember-color">
                        <input type="color" value={gradientB.toLowerCase()} onChange={(event) => setAppearance({ tabsEmberGradientB: event.target.value.toUpperCase() })} />
                      </label>
                    </span>
                  </div>
                ) : null}
                <div className="settings-row">
                  <SettingsRowText label="Ángulo" hint="Hacia dónde va el degradado." />
                  <div className="range-field">
                    <output>{`${appearanceNumber(values, "tabsEmberGradientAngle")}°`}</output>
                    <RangeInput id="pref-tabs-ember-gradient-angle" min={0} max={360} step={15} value={appearanceNumber(values, "tabsEmberGradientAngle")} onValue={(value) => setAppearance({ tabsEmberGradientAngle: value })} />
                  </div>
                </div>
                <div className="settings-row">
                  <SettingsRowText label="Mezcla" hint="Cómo se combina con los glifos." />
                  <AppearancePicker id="pref-tabs-ember-gradient-blend" title="Mezcla" srLabel="Mezcla" options={BLEND_OPTIONS} value={appearanceText(values, "tabsEmberGradientBlend") || "color"} onChange={(value) => setAppearance({ tabsEmberGradientBlend: value })} />
                </div>
                <div className="settings-row">
                  <SettingsRowText label="Fuerza del degradado" hint="" />
                  <div className="range-field">
                    <output>{`${appearanceNumber(values, "tabsEmberGradientStrength")}%`}</output>
                    <RangeInput id="pref-tabs-ember-gradient-strength" min={10} max={100} step={5} value={appearanceNumber(values, "tabsEmberGradientStrength")} onValue={(value) => setAppearance({ tabsEmberGradientStrength: value })} />
                  </div>
                </div>
              </>
            ) : null}
          </div>
          {source === "ember" && EMBER_GROUPS.map((group) => (
            <div className="settings-card" key={group.title}>
              <div className="tabs-ember-group-title">{group.title}</div>
              {group.fields.map((field) => (
                <div className="settings-row" key={field.key}>
                  <SettingsRowText label={field.label} hint="" />
                  <span className="tabs-ember-field">
                    {options[field.key] !== presetBase()[field.key] && presetBase()[field.key] !== undefined ? (
                      <button type="button" className="tabs-ember-revert" title="Volver al valor del estilo" aria-label={`Volver ${field.label} al valor del estilo`} onClick={() => change(field.key, presetBase()[field.key] as EmberValue)}>
                        ↺
                      </button>
                    ) : null}
                    {fieldControl(field)}
                  </span>
                </div>
              ))}
            </div>
          ))}
        </>
      ) : null}
    </>
  );
};
