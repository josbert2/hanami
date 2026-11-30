import { useState } from "react";
import "@/styles/theme-generator.css";
import { useShallow } from "zustand/react/shallow";
import { useTemaStore } from "@/components/views/tema/tema-store";
import { useGoToView } from "@/hooks/use-go-to-view";
import { THEME_CARDS, THEME_OPTIONS } from "./appearance-constants";
import type { AppearanceGroupProps } from "./appearance-group-props";
import { AppearancePicker } from "./appearance-picker";
import { useAppearanceStore } from "./appearance-store";
import { type CustomTheme, readCustomThemes, saveCustomThemes, themeOrb } from "./utils/custom-themes";

export const ThemesGroup = ({ isSectionShown }: AppearanceGroupProps) => {
  const { theme, setTheme } = useAppearanceStore(useShallow((state) => ({ theme: state.theme, setTheme: state.setTheme })));
  const [customThemes, setCustomThemes] = useState(readCustomThemes);
  const goToView = useGoToView();
  const options = [...THEME_OPTIONS, ...customThemes.map((custom) => ({ id: custom.id, label: custom.name, description: "Hecho por ti" }))];
  const describeTheme = (value: string) => ({ description: options.find((option) => option.id === value)?.description });
  const remove = (custom: CustomTheme) => {
    const rest = customThemes.filter((candidate) => candidate.id !== custom.id);
    saveCustomThemes(rest);
    setCustomThemes(rest);
    if (theme === custom.id) setTheme("grafito");
  };
  // Making or editing a theme happens over the real app (views/tema): back to the workspaces with the editor floating.
  const openEditor = (themeId: string | null) => {
    useTemaStore.getState().open(themeId);
    void goToView("workspaces");
  };

  return (
    <section className="settings-group" data-settings-section="appearance" hidden={!isSectionShown("appearance")}>
      <h2>Temas</h2>
      <div className="theme-cards" id="theme-cards">
        {THEME_CARDS.map((card) => (
          <button key={card.id} type="button" className={card.id === theme ? "theme-card is-on" : "theme-card"} data-theme-pick={card.id} onClick={() => setTheme(card.id)}>
            <span className="theme-orbs">
              {card.orbs.map((orb) => (
                <i key={orb} style={{ background: orb }}></i>
              ))}
              {card.orbs.length === 1 ? <i className="is-accent"></i> : null}
            </span>
            <strong>{card.label}</strong>
            <span>{card.hint}</span>
          </button>
        ))}
        {customThemes.map((custom) => (
          <div key={custom.id} className="theme-card-custom">
            <button type="button" className={custom.id === theme ? "theme-card is-on" : "theme-card"} data-theme-pick={custom.id} onClick={() => setTheme(custom.id)}>
              <span className="theme-orbs">
                <i style={{ background: themeOrb(custom) }}></i>
                <i className="is-accent" style={custom.accent ? { background: custom.accent } : undefined}></i>
              </span>
              <strong>{custom.name}</strong>
              <span>Hecho por ti</span>
            </button>
            <div className="theme-card-tools">
              <button type="button" aria-label={`Editar ${custom.name}`} data-tip="Editar" onClick={() => openEditor(custom.id)}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16v4Z" /></svg>
              </button>
              <button type="button" aria-label={`Borrar ${custom.name}`} data-tip="Borrar" onClick={() => remove(custom)}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12" /></svg>
              </button>
            </div>
          </div>
        ))}
        <button type="button" className="theme-card theme-card-new" onClick={() => openEditor(null)}>
          <span className="theme-orbs">
            <i>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
            </i>
          </span>
          <strong>Crear tema</strong>
          <span>Toca y cambia cada color</span>
        </button>
      </div>
      <AppearancePicker id="theme" title="Tema" isLabelHidden options={options} value={theme} describe={describeTheme} onChange={setTheme} />
    </section>
  );
};
