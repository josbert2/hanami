import { useShallow } from "zustand/react/shallow";
import type { AppearanceGroupProps } from "./appearance-group-props";
import { useAppearanceStore } from "./appearance-store";
import { SettingsRowText } from "./settings-row-text";
import { SwitchButton } from "./switch-button";
import { liteModeChanges } from "./utils/lite-mode-changes";

// First thing in Apariencia: the one switch that makes the app light when the computer is struggling.
export const LiteGroup = ({ isSectionShown }: AppearanceGroupProps) => {
  const { values, setAppearance } = useAppearanceStore(useShallow((state) => ({ values: state.values, setAppearance: state.setAppearance })));
  return (
    <section className="settings-group" data-settings-section="appearance" hidden={!isSectionShown("appearance")}>
      <h2>Rendimiento</h2>
      <div className="settings-card">
        <div className="settings-row">
          <SettingsRowText label="Modo lite" hint="Apaga lo que dibuja o se anima mientras solo lees: animaciones, blur, el fondo animado del vidrio, minimapa, sonidos, el gradiente del compositor, el modo AFK y el baile de Mochi, que queda casi quieto. Al apagarlo vuelve todo como estaba. Atajo: Alt + L." />
          <SwitchButton id="pref-lite" label="Modo lite" isOn={values.lite === "on"} onToggle={() => setAppearance(liteModeChanges(values))} />
        </div>
      </div>
    </section>
  );
};
