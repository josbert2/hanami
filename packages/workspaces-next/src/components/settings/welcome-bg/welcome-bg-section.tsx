import { CloseX } from "@/components/icons/close-x";
import { useShallow } from "zustand/react/shallow";
import { AppearancePicker } from "@/components/settings/appearance/appearance-picker";
import { appearanceNumber, appearanceText, useAppearanceStore } from "@/components/settings/appearance/appearance-store";
import { RangeInput } from "@/components/settings/appearance/range-input";
import { SettingsRowText } from "@/components/settings/appearance/settings-row-text";
import { SwitchButton } from "@/components/settings/appearance/switch-button";
import GradientASCII from "@/vendor/gradient-ascii/GradientASCII";
import "@/styles/welcome-bg-section.css";
import { useState } from "react";
import { readSavedTemplates, readWelcomeAscii, WELCOME_ASCII_DEFAULTS, WELCOME_CHARACTER_SETS, WELCOME_PRESETS, WELCOME_RANGES, WELCOME_TEMPLATES, type WelcomeAsciiOptions } from "./welcome-ascii-options";

const SHAPES = [
  { id: "horizon", label: "Horizonte" },
  { id: "pinch", label: "Pellizco" },
  { id: "rise", label: "Amanecer" },
  { id: "eclipse", label: "Eclipse" },
];
const CLICK_EFFECTS = [
  { id: "wave", label: "Onda" },
  { id: "burst", label: "Estallido" },
  { id: "none", label: "Ninguno" },
];
const MAX_COLORS = 8;
const MIN_COLORS = 2;

// Ajustes → Inicio: the welcome screen's background (GradientASCII), on or off, with every option it has and a live preview.
export const WelcomeBgSection = () => {
  const { values, setAppearance } = useAppearanceStore(useShallow((state) => ({ values: state.values, setAppearance: state.setAppearance })));
  const isOn = appearanceText(values, "welcomeAsciiOn") === "on";
  const options = readWelcomeAscii(values.welcomeAscii);
  const save = (changes: Partial<WelcomeAsciiOptions>) => setAppearance({ welcomeAscii: JSON.stringify({ ...options, ...changes }) });
  const templates = readSavedTemplates(values.welcomeAsciiTemplates);
  const [templateName, setTemplateName] = useState("");
  const apply = (next: WelcomeAsciiOptions) => setAppearance({ welcomeAscii: JSON.stringify(next) });
  const reset = () => apply(WELCOME_ASCII_DEFAULTS);
  const saveTemplate = () => {
    const name = templateName.trim() || `Plantilla ${templates.length + 1}`;
    setAppearance({ welcomeAsciiTemplates: JSON.stringify([...templates.filter((item) => item.name !== name), { name, options }]) });
    setTemplateName("");
  };
  const deleteTemplate = (name: string) => setAppearance({ welcomeAsciiTemplates: JSON.stringify(templates.filter((item) => item.name !== name)) });
  const swatch = (colors: string[]) => ({ backgroundImage: `linear-gradient(90deg, ${colors.join(", ")})` });
  const characterId = WELCOME_CHARACTER_SETS.some(([chars]) => chars === options.characters) ? options.characters : "custom";

  return (
    <>
      <div className="settings-card">
        <div className="settings-row">
          <SettingsRowText label="Fondo animado del inicio" hint="Un gradiente de glifos detrás de la bienvenida de cada sesión nueva (Mochi grande y el cuadro de mensaje). Sigue al mouse y reacciona al clic." />
          <SwitchButton id="pref-welcome-ascii" label="Fondo animado del inicio" isOn={isOn} onToggle={() => setAppearance({ welcomeAsciiOn: isOn ? "off" : "on" })} />
        </div>
      </div>
      {isOn ? (
        <>
          <div className="welcome-bg-preview">
            <GradientASCII {...options} />
            <span>Vista previa · mueve el mouse y haz clic</span>
            <button type="button" className="welcome-bg-preview-reset" onClick={reset}>
              Restablecer
            </button>
          </div>
          <div className="settings-card">
            <div className="settings-row is-stacked">
              <SettingsRowText label="Plantillas" hint="Todas las opciones de una vez. Las tuyas guardan exactamente lo que tienes ahora." />
              <div className="welcome-bg-presets">
                {WELCOME_TEMPLATES.map((item) => (
                  <button key={item.id} type="button" className="welcome-bg-preset" onClick={() => apply(item.options)}>
                    <span style={swatch(item.options.colors)} />
                    {item.label}
                  </button>
                ))}
              </div>
              {templates.length ? (
                <div className="welcome-bg-presets">
                  {templates.map((item) => (
                    <span key={item.name} className="welcome-bg-preset is-mine">
                      <button type="button" className="welcome-bg-mine-apply" onClick={() => apply({ ...WELCOME_ASCII_DEFAULTS, ...item.options })}>
                        <span style={swatch(item.options.colors)} />
                        {item.name}
                      </button>
                      <button type="button" className="welcome-bg-mine-delete" aria-label={`Borrar la plantilla ${item.name}`} title="Borrar" onClick={() => deleteTemplate(item.name)}>
                        <CloseX />
                      </button>
                    </span>
                  ))}
                </div>
              ) : null}
              <div className="welcome-bg-save">
                <input value={templateName} placeholder="Nombre de la plantilla" onChange={(event) => setTemplateName(event.target.value)} onKeyDown={(event) => event.key === "Enter" && saveTemplate()} />
                <button type="button" className="welcome-bg-reset" onClick={saveTemplate}>
                  Guardar como plantilla
                </button>
              </div>
            </div>
          </div>
          <div className="settings-card">
            <div className="settings-row is-stacked">
              <SettingsRowText label="Preset" hint="Un punto de partida: colores y forma." />
              <div className="welcome-bg-presets">
                {WELCOME_PRESETS.map((preset) => (
                  <button key={preset.id} type="button" className="welcome-bg-preset" onClick={() => save({ colors: preset.colors, shape: preset.shape })}>
                    <span style={{ backgroundImage: `linear-gradient(90deg, ${preset.colors.join(", ")})` }} />
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="settings-row is-stacked">
              <div className="welcome-bg-colors-head">
                <SettingsRowText label="Colores" hint={`De ${MIN_COLORS} a ${MAX_COLORS}, del borde al centro.`} />
                <span className="welcome-bg-count">
                  <button type="button" aria-label="Quitar un color" disabled={options.colors.length <= MIN_COLORS} onClick={() => save({ colors: options.colors.slice(0, -1) })}>
                    −
                  </button>
                  <button type="button" aria-label="Agregar un color" disabled={options.colors.length >= MAX_COLORS} onClick={() => save({ colors: [...options.colors, options.colors.at(-1) ?? "#ffffff"] })}>
                    +
                  </button>
                </span>
              </div>
              <div className="welcome-bg-colors">
                {options.colors.map((color, index) => (
                  <label key={index} className="welcome-bg-color" style={{ background: color }}>
                    <input type="color" value={color.toLowerCase()} aria-label={`Color ${index + 1}`} onChange={(event) => save({ colors: options.colors.map((current, at) => (at === index ? event.target.value : current)) })} />
                  </label>
                ))}
              </div>
            </div>
            <div className="settings-row">
              <SettingsRowText label="Forma" hint="" />
              <AppearancePicker id="welcome-shape" title="Forma" srLabel="Forma" options={SHAPES} value={options.shape} onChange={(value) => save({ shape: value as WelcomeAsciiOptions["shape"] })} />
            </div>
            <div className="settings-row">
              <SettingsRowText label="Caracteres" hint="" />
              <AppearancePicker id="welcome-characters" title="Caracteres" srLabel="Caracteres" options={[...WELCOME_CHARACTER_SETS.map(([id, label]) => ({ id, label })), { id: "custom", label: "Propios" }]} value={characterId} onChange={(value) => save({ characters: value === "custom" ? options.characters : value })} />
            </div>
            {characterId === "custom" ? (
              <div className="settings-row">
                <SettingsRowText label="Tus caracteres" hint="Del más vacío al más lleno; el primero suele ser un espacio." />
                <input className="welcome-bg-chars" value={options.characters} onChange={(event) => save({ characters: event.target.value || " " })} spellCheck={false} />
              </div>
            ) : null}
            <div className="settings-row">
              <SettingsRowText label="Efecto al hacer clic" hint="" />
              <AppearancePicker id="welcome-click" title="Efecto al hacer clic" srLabel="Efecto al hacer clic" options={CLICK_EFFECTS} value={options.clickEffect} onChange={(value) => save({ clickEffect: value as WelcomeAsciiOptions["clickEffect"] })} />
            </div>
          </div>
          <div className="settings-card">
            {WELCOME_RANGES.map((range) => (
              <div className="settings-row" key={range.key}>
                <SettingsRowText label={range.label} hint="" />
                <div className="range-field">
                  <output>{range.unit ? `${options[range.key]}${range.unit}` : Number(options[range.key]).toFixed(2)}</output>
                  <RangeInput id={`welcome-${range.key}`} min={range.min} max={range.max} step={range.step} value={Number(options[range.key])} onValue={(value) => save({ [range.key]: value })} />
                </div>
              </div>
            ))}
            <div className="settings-row">
              <SettingsRowText label="Interacción con el mouse" hint="Los glifos se revuelven donde pasa el puntero." />
              <SwitchButton id="welcome-mouse" label="Interacción con el mouse" isOn={options.mouseInteraction} onToggle={() => save({ mouseInteraction: !options.mouseInteraction })} />
            </div>
            <div className="settings-row">
              <SettingsRowText label="Entrada" hint="Aparece de a poco al abrir una sesión nueva." />
              <SwitchButton id="welcome-intro" label="Entrada" isOn={options.intro} onToggle={() => save({ intro: !options.intro })} />
            </div>
            <div className="settings-row">
              <SettingsRowText label="Modo claro" hint="Glifos oscuros sobre fondo claro." />
              <SwitchButton id="welcome-light" label="Modo claro" isOn={options.lightMode} onToggle={() => save({ lightMode: !options.lightMode })} />
            </div>
            <div className="settings-row">
              <SettingsRowText label="Visibilidad" hint="Cuánto se ve el fondo detrás de la bienvenida." />
              <div className="range-field">
                <output>{`${appearanceNumber(values, "welcomeAsciiOpacity")}%`}</output>
                <RangeInput id="welcome-opacity" min={10} max={100} step={5} value={appearanceNumber(values, "welcomeAsciiOpacity")} onValue={(value) => setAppearance({ welcomeAsciiOpacity: value })} />
              </div>
            </div>
            <div className="settings-row">
              <SettingsRowText label="Restablecer" hint="Vuelve a los valores originales del componente." />
              <button type="button" className="welcome-bg-reset" onClick={reset}>
                Restablecer
              </button>
            </div>
          </div>
        </>
      ) : null}
    </>
  );
};
