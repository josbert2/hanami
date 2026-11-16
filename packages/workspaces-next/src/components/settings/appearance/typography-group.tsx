import { useShallow } from "zustand/react/shallow";
import { APPEARANCE_DEFAULTS, COMPOSER_FONT_OPTIONS, FONT_OPTIONS, LEADING_OPTIONS, MONO_OPTIONS, MONO_SIZE_OPTIONS, NUMERIC_SELECT_KEYS, READING_FONT_OPTIONS, READING_SIZE_OPTIONS, SIZE_OPTIONS, UI_FONT_RESET_KEYS } from "./appearance-constants";
import type { AppearanceGroupProps } from "./appearance-group-props";
import { AppearancePicker, type AppearanceOption } from "./appearance-picker";
import { type AppearanceKey, appearanceText, isAppearanceDefault, useAppearanceStore } from "./appearance-store";
import { SettingsRowText } from "./settings-row-text";
import { SwitchButton } from "./switch-button";
import { ComposerSample, DiffSample, InterfaceTypeSample, ReadingSample, TerminalSample } from "./type-samples";

interface TypePickerProps {
  appearanceKey: AppearanceKey;
  title: string;
  srLabel: string;
  options: AppearanceOption[];
  labelClassName?: string;
  isLabelHidden?: boolean;
}

const TypePicker = ({ appearanceKey, title, srLabel, options, labelClassName, isLabelHidden }: TypePickerProps) => {
  const { value, setAppearance } = useAppearanceStore(useShallow((state) => ({ value: appearanceText(state.values, appearanceKey), setAppearance: state.setAppearance })));
  return (
    <AppearancePicker
      id={`pref-${appearanceKey}`}
      title={title}
      srLabel={srLabel}
      labelClassName={labelClassName}
      isLabelHidden={isLabelHidden}
      options={options}
      value={value}
      onChange={(next) => setAppearance({ [appearanceKey]: NUMERIC_SELECT_KEYS.has(appearanceKey) ? Number(next) : next })}
    />
  );
};

const ResetIcon = () => (
  <svg viewBox="0 0 24 24" width="13" height="13">
    <path d="M3 12a9 9 0 1 0 3-6.7L3 8"></path>
    <path d="M3 3v5h5"></path>
  </svg>
);

export const TypographyGroup = ({ isSectionShown }: AppearanceGroupProps) => {
  const { values, setAppearance } = useAppearanceStore(useShallow((state) => ({ values: state.values, setAppearance: state.setAppearance })));
  const isAdvanced = values.typeAdvanced === "on";
  const isUiFontDefault = UI_FONT_RESET_KEYS.every((key) => isAppearanceDefault(values, key));
  const resetUiFont = () => setAppearance(Object.fromEntries(UI_FONT_RESET_KEYS.map((key) => [key, APPEARANCE_DEFAULTS[key]])));

  return (
    <section className="settings-group" data-settings-section="appearance" hidden={!isSectionShown("appearance")}>
      <div className="settings-group-head">
        <h2>Tipografía</h2>
        <label className="advanced-toggle">
          {"Avanzado "}
          <SwitchButton id="pref-type-advanced" label="Opciones avanzadas de tipografía" isOn={isAdvanced} onToggle={() => setAppearance({ typeAdvanced: isAdvanced ? "off" : "on" })} />
        </label>
      </div>
      <div className="settings-card">
        <div className="settings-row is-stacked">
          <div className="type-head">
            <div>
              <div className="settings-label">
                {"Fuente de la interfaz "}
                <button type="button" className="type-reset" data-type-reset={UI_FONT_RESET_KEYS.join(",")} aria-label="Volver a la fuente por defecto" title="Volver a la fuente por defecto" hidden={isUiFontDefault} onClick={resetUiFont}>
                  <ResetIcon />
                </button>
              </div>
              <div className="settings-hint">Todo lo que no es código ni terminal.</div>
            </div>
            <div className="type-controls">
              <TypePicker appearanceKey="font" title="Fuente" srLabel="Fuente" options={FONT_OPTIONS} />
              <TypePicker appearanceKey="size" title="Tamaño" srLabel="Tamaño" options={SIZE_OPTIONS} />
            </div>
          </div>
          <div className="type-advanced" hidden={!isAdvanced}>
            <span className="settings-hint">Interlineado</span>
            <TypePicker appearanceKey="leading" title="Interlineado" srLabel="Interlineado" options={LEADING_OPTIONS} />
          </div>
          <InterfaceTypeSample />
        </div>
        <div className="settings-row is-stacked">
          <div className="type-head">
            <SettingsRowText label="Fuente del composer" hint="Donde escribes los mensajes y su barra de opciones." />
            <div className="type-controls">
              <TypePicker appearanceKey="composerFont" title="Fuente del composer" srLabel="Fuente del composer" options={COMPOSER_FONT_OPTIONS} />
            </div>
          </div>
          <ComposerSample />
        </div>
        <div className="settings-row is-stacked">
          <div className="type-head">
            <SettingsRowText label="Fuente de las respuestas" hint="Lo que escribe Claude. Aparte de la interfaz, pensada para leer." />
            <div className="type-controls">
              <TypePicker appearanceKey="readingFont" title="Fuente de las respuestas" srLabel="Fuente de las respuestas" options={READING_FONT_OPTIONS} />
              <TypePicker appearanceKey="readingSize" title="Tamaño de las respuestas" srLabel="Tamaño de las respuestas" options={READING_SIZE_OPTIONS} />
            </div>
          </div>
          <ReadingSample />
        </div>
        <div className="settings-row is-stacked">
          <div className="type-head">
            <SettingsRowText label="Fuente monoespaciada" hint="Código, diffs, archivos y la terminal." />
            <div className="type-controls">
              <TypePicker appearanceKey="mono" title="Fuente mono" srLabel="Fuente mono" options={MONO_OPTIONS} />
              <TypePicker appearanceKey="monoSize" title="Tamaño mono" srLabel="Tamaño mono" options={MONO_SIZE_OPTIONS} labelClassName="select type-advanced" isLabelHidden={!isAdvanced} />
            </div>
          </div>
          <DiffSample />
          <TerminalSample />
        </div>
        <div className="settings-row">
          <SettingsRowText label="Ajuste de línea" hint="Parte las líneas largas en código, diffs y archivos." />
          <SwitchButton id="pref-wrap" label="Ajuste de línea" isOn={values.wrap === "on"} onToggle={() => setAppearance({ wrap: values.wrap === "on" ? "off" : "on" })} />
        </div>
      </div>
    </section>
  );
};
