import { useShallow } from "zustand/react/shallow";
import type { AppearanceGroupProps } from "./appearance-group-props";
import { AppearancePicker } from "./appearance-picker";
import { ComposerBeamPreview } from "./composer-beam-preview";
import { COMPOSER_BEAM_COLORS, COMPOSER_BEAM_STYLES, TAB_FINISH_STYLES } from "./appearance-constants";
import { appearanceNumber, useAppearanceStore } from "./appearance-store";
import { RangeInput } from "./range-input";
import { SettingsRowText } from "./settings-row-text";
import { SwitchButton } from "./switch-button";
import { liteModeChanges } from "./utils/lite-mode-changes";

export const MotionGroup = ({ isSectionShown }: AppearanceGroupProps) => {
  const { values, setAppearance } = useAppearanceStore(useShallow((state) => ({ values: state.values, setAppearance: state.setAppearance })));
  const panel = appearanceNumber(values, "panel");
  return (
    <section className="settings-group" data-settings-section="appearance" hidden={!isSectionShown("appearance")}>
      <h2>Movimiento</h2>
      <div className="settings-card">
        <div className="settings-row">
          <SettingsRowText label="Modo lite" hint="Apaga lo que dibuja o se anima mientras solo lees: animaciones, blur, minimapa, sonidos, el gradiente del compositor, el modo AFK y el baile de Mochi, que queda casi quieto. Al apagarlo vuelve todo como estaba." />
          <SwitchButton id="pref-lite" label="Modo lite" isOn={values.lite === "on"} onToggle={() => setAppearance(liteModeChanges(values))} />
        </div>
        <div className="settings-row">
          <SettingsRowText label="Animaciones de la interfaz" hint="Paneles, listas y avisos animados. Mochi sigue animado igual." />
          <SwitchButton id="pref-motion" label="Animaciones de la interfaz" isOn={values.motion === "on"} onToggle={() => setAppearance({ motion: values.motion === "on" ? "off" : "on" })} />
        </div>
        <div className="settings-row">
          <SettingsRowText label="Borde animado del composer" hint="Un brillo que recorre el borde de la caja donde escribes. Se apaga con el Modo lite." />
          <AppearancePicker id="pref-composer-beam" title="Borde animado del composer" srLabel="Borde animado del composer" options={COMPOSER_BEAM_STYLES} value={String(values.composerBeam ?? "off")} onChange={(value) => setAppearance({ composerBeam: value })} />
        </div>
        {values.composerBeam && values.composerBeam !== "off" ? (
          <div className="settings-row">
            <SettingsRowText label="Colores del borde" hint="La paleta del brillo." />
            <AppearancePicker id="pref-composer-beam-colors" title="Colores del borde" srLabel="Colores del borde" options={COMPOSER_BEAM_COLORS} value={String(values.composerBeamColors ?? "colorful")} onChange={(value) => setAppearance({ composerBeamColors: value })} />
          </div>
        ) : null}
        {values.composerBeam && values.composerBeam !== "off" ? (
          <div className="settings-row">
            <SettingsRowText label="Reacciona a la corrida" hint="Tus colores mientras trabaja, dorado si espera tu permiso, un destello verde si terminó bien o rojo si falló, y se apaga cuando no hay nada corriendo." />
            <SwitchButton id="pref-composer-beam-react" label="Reacciona a la corrida" isOn={(values.composerBeamReact ?? "on") === "on"} onToggle={() => setAppearance({ composerBeamReact: (values.composerBeamReact ?? "on") === "on" ? "off" : "on" })} />
          </div>
        ) : null}
        {values.composerBeam && values.composerBeam !== "off" ? <ComposerBeamPreview /> : null}
        <div className="settings-row">
          <SettingsRowText label="Borde animado de las pestañas" hint="El mismo brillo en cada pestaña según su corrida: tus colores trabajando, dorado si espera permiso, verde cuando terminó (hasta que la abras) y rojo si falló." />
          <SwitchButton id="pref-tabs-beam" label="Borde animado de las pestañas" isOn={values.tabsBeam === "on"} onToggle={() => setAppearance({ tabsBeam: values.tabsBeam === "on" ? "off" : "on" })} />
        </div>
        <div className="settings-row">
          <SettingsRowText label="Pestaña que terminó" hint="Cómo avisa una pestaña que terminó sin que la estés mirando, hasta que la abras." />
          <AppearancePicker id="pref-tabs-finish" title="Pestaña que terminó" srLabel="Pestaña que terminó" options={TAB_FINISH_STYLES} value={String(values.tabsFinish ?? "beam")} onChange={(value) => setAppearance({ tabsFinish: value })} />
        </div>
        <div className="settings-row">
          <SettingsRowText label="Animación de paneles" hint="Cuánto tarda en abrirse el panel de trabajo, la barra lateral y las sesiones. 0 = instantáneo." />
          <div className="range-field">
            <span className="panel-preview" aria-hidden="true">
              <i></i>
            </span>
            <output id="out-panel">{`${panel} ms`}</output>
            <RangeInput id="pref-panel" min={0} max={400} step={20} value={panel} onValue={(value) => setAppearance({ panel: value })} />
          </div>
        </div>
      </div>
    </section>
  );
};
