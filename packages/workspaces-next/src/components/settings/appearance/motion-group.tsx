import { useShallow } from "zustand/react/shallow";
import type { AppearanceGroupProps } from "./appearance-group-props";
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
