import { useShallow } from "zustand/react/shallow";
import { SCHEME_CARDS } from "./appearance-constants";
import type { AppearanceGroupProps } from "./appearance-group-props";
import { appearanceText, useAppearanceStore } from "./appearance-store";

export const SchemeGroup = ({ isSectionShown }: AppearanceGroupProps) => {
  const { scheme, setAppearance } = useAppearanceStore(useShallow((state) => ({ scheme: appearanceText(state.values, "scheme"), setAppearance: state.setAppearance })));
  return (
    <section className="settings-group" data-settings-section="appearance" hidden={!isSectionShown("appearance")}>
      <h2>Esquema de color</h2>
      <div className="scheme-cards" id="scheme-cards">
        {SCHEME_CARDS.map((card) => (
          <button key={card.id} type="button" className={card.id === scheme ? "scheme-card is-on" : "scheme-card"} data-scheme-pick={card.id} onClick={() => setAppearance({ scheme: card.id })}>
            <span className={`scheme-preview is-${card.id}`}>
              <i className="sp-side"></i>
              <i className="sp-main">
                <b></b>
                <b></b>
                <b className="sp-accent"></b>
              </i>
            </span>
            <strong>{card.label}</strong>
          </button>
        ))}
      </div>
    </section>
  );
};
