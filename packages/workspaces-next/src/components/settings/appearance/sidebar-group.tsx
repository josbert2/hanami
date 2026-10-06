import { useState } from "react";
import { useShallow } from "zustand/react/shallow";
import { readStoredText } from "@/utils/read-stored-text";
import { savePref } from "@/utils/save-pref";
import { COMPACT_DESCRIPTIONS, COMPACT_OPTIONS, SESSION_STYLE_OPTIONS, SESSION_STYLE_STORAGE_KEY } from "./appearance-constants";
import type { AppearanceGroupProps } from "./appearance-group-props";
import { AppearancePicker } from "./appearance-picker";
import { appearanceText, useAppearanceStore } from "./appearance-store";
import { SettingsRowText } from "./settings-row-text";
import { SwitchButton } from "./switch-button";

const describeSessionStyle = (value: string) => ({ description: value === "cards" ? "Tarjeta con proyecto, hora, rama y “Lista” para archivar" : "Una línea por sesión, lo más compacto" });
const describeCompact = (value: string) => ({ description: COMPACT_DESCRIPTIONS[value] });

export const SidebarGroup = ({ isSectionShown }: AppearanceGroupProps) => {
  const { values, setAppearance } = useAppearanceStore(useShallow((state) => ({ values: state.values, setAppearance: state.setAppearance })));
  const [sessionStyle, setSessionStyle] = useState(() => (readStoredText(SESSION_STYLE_STORAGE_KEY) === "cards" ? "cards" : "list"));
  const pickSessionStyle = (value: string) => {
    setSessionStyle(value);
    savePref(SESSION_STYLE_STORAGE_KEY, value);
  };
  return (
    <section className="settings-group" data-settings-section="appearance" hidden={!isSectionShown("appearance")}>
      <h2>Barra lateral</h2>
      <div className="settings-card">
        <div className="settings-row">
          <SettingsRowText label="Sesiones" hint="Lista compacta o tarjetas con hora y rama." />
          <AppearancePicker id="session-style" title="Sesiones" srLabel="Estilo de sesiones" align="start" options={SESSION_STYLE_OPTIONS} value={sessionStyle} describe={describeSessionStyle} onChange={pickSessionStyle} />
        </div>
        <div className="settings-row">
          <SettingsRowText label="Barra lateral compacta" hint="Solo iconos para los workspaces, sesiones más apretadas, o ambas." />
          <div className="range-field">
            <span className="compact-preview" aria-hidden="true">
              <i></i>
              <i></i>
              <i></i>
            </span>
            <AppearancePicker id="pref-compact" title="Barra lateral compacta" srLabel="Barra lateral compacta" options={COMPACT_OPTIONS} value={appearanceText(values, "compact")} describe={describeCompact} onChange={(value) => setAppearance({ compact: value })} />
          </div>
        </div>
        <div className="settings-row">
          <SettingsRowText label="Agrupar por categoría" hint="En curso, En pausa, Terminados… Apágalo para una lista plana." />
          <SwitchButton id="pref-grouping" label="Agrupar por categoría" isOn={values.grouping === "on"} onToggle={() => setAppearance({ grouping: values.grouping === "on" ? "off" : "on" })} />
        </div>
      </div>
    </section>
  );
};
