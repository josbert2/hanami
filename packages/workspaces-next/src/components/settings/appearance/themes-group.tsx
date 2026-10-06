import { useShallow } from "zustand/react/shallow";
import { THEME_CARDS, THEME_OPTIONS } from "./appearance-constants";
import type { AppearanceGroupProps } from "./appearance-group-props";
import { AppearancePicker } from "./appearance-picker";
import { useAppearanceStore } from "./appearance-store";

const describeTheme = (value: string) => ({ description: THEME_OPTIONS.find((option) => option.id === value)?.description });

export const ThemesGroup = ({ isSectionShown }: AppearanceGroupProps) => {
  const { theme, setTheme } = useAppearanceStore(useShallow((state) => ({ theme: state.theme, setTheme: state.setTheme })));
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
      </div>
      <AppearancePicker id="theme" title="Tema" isLabelHidden options={THEME_OPTIONS} value={theme} describe={describeTheme} onChange={setTheme} />
    </section>
  );
};
