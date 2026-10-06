import { useShallow } from "zustand/react/shallow";
import { ACCENT_OPTIONS } from "./appearance-constants";
import type { AppearanceGroupProps } from "./appearance-group-props";
import { AppearancePicker } from "./appearance-picker";
import { useAppearanceStore } from "./appearance-store";
import { SettingsRowText } from "./settings-row-text";

const describeAccent = (value: string) => ({ icon: <span className="accent-swatch" style={{ background: ACCENT_OPTIONS.find((option) => option.id === value)?.color }}></span> });

export const AccentGroup = ({ isSectionShown }: AppearanceGroupProps) => {
  const { accent, setAccent } = useAppearanceStore(useShallow((state) => ({ accent: state.accent, setAccent: state.setAccent })));
  return (
    <section className="settings-group" data-settings-section="appearance" hidden={!isSectionShown("appearance")}>
      <h2>Color de acento</h2>
      <div className="settings-card accent-select">
        <div className="settings-row">
          <SettingsRowText label="Acento" hint="Botón de enviar, workspace activo, loader y checks (en Grafito)." />
          <div className="accent-orbs" id="accent-orbs">
            {ACCENT_OPTIONS.map((option) => (
              <button key={option.id} type="button" className={option.id === accent ? "is-on" : undefined} data-accent-pick={option.id} style={{ "--orb": option.color }} aria-label={option.label} onClick={() => setAccent(option.id)}></button>
            ))}
          </div>
        </div>
        <AppearancePicker id="accent" title="Color" isLabelHidden options={ACCENT_OPTIONS} value={accent} describe={describeAccent} onChange={setAccent} />
      </div>
    </section>
  );
};
