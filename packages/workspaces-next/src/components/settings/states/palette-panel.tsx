import type { KeyboardEvent } from "react";
import { HEX_COLOR, MIN_PALETTE_SLOTS, PALETTE_BAR_KEYS, PALETTE_DOT_KEYS, STATE_KEYS, STATE_PALETTES } from "./states-constants";
import { applySavedPalette, deleteSavedPalette, pickStudioPalette, saveDraftAsPalette } from "./states-store";
import type { StateSettings } from "./states-types";
import { CloseIcon, SaveIcon } from "./studio-icons";
import { draftColors } from "./utils/draft-colors";
import { paletteColor } from "./utils/palette-color";
import { savedPalettes } from "./utils/saved-palettes";

const GHOST_SLOT_BARS = [0, 1, 2];

const pressOnKey = (event: KeyboardEvent<HTMLDivElement>) => {
  if (event.target !== event.currentTarget || !["Enter", " "].includes(event.key)) return;
  event.preventDefault();
  event.currentTarget.click();
};

export const PalettePanel = ({ draft }: { draft: StateSettings }) => {
  const isCustom = draft.statePalette === "custom" || Object.keys(draft.stateColors).length > 0;
  const colors = draftColors(draft);
  const mine = savedPalettes();
  return (
    <>
      <div className="st-sec-h">
        <h3>Paleta</h3>
        <p>Un juego de colores para todos los estados. Después cambias el que quieras en Por estado.</p>
      </div>
      <div className="st-presets">
        {STATE_PALETTES.map((palette) => (
          <button key={palette.id} type="button" className="st-preset" data-st-palette={palette.id} aria-pressed={!isCustom && draft.statePalette === palette.id} onClick={() => pickStudioPalette(palette.id)}>
            <span className="st-dots">
              {PALETTE_DOT_KEYS.map((key) => (
                <i key={key} style={{ "--c": paletteColor(palette.id, key) }}></i>
              ))}
            </span>
            <span>
              {palette.label}
              {palette.hint ? (
                <>
                  {" "}
                  <small>{palette.hint}</small>
                </>
              ) : null}
            </span>
          </button>
        ))}
        <button type="button" className={isCustom ? "st-preset" : "st-preset is-custom"} data-st-palette="custom" aria-pressed={isCustom} onClick={() => pickStudioPalette("custom")}>
          <span className="st-dots">
            {PALETTE_DOT_KEYS.map((key) => (
              <i key={key} style={{ "--c": colors[key] }}></i>
            ))}
          </span>
          <span>Personalizada</span>
        </button>
      </div>
      <div className="st-mine">
        <div className="st-mine-head">
          <div>
            <div className="settings-label">Mis paletas</div>
            <div className="settings-hint">{mine.length ? "Toca una para usarla en la vista previa." : "Aún no guardas ninguna. Guarda la combinación actual para volver a ella."}</div>
          </div>
          <button type="button" className="st-btn is-primary" data-st-save-palette="" onClick={saveDraftAsPalette}>
            <SaveIcon />
            Guardar como paleta
          </button>
        </div>
        <div className="st-mine-slots">
          {mine.map((palette) => (
            <div
              key={palette.id}
              className="st-slot"
              role="button"
              tabIndex={0}
              data-st-mine={palette.id}
              aria-pressed={STATE_KEYS.every((key) => palette.colors[key] === colors[key])}
              onClick={() => applySavedPalette(palette.id)}
              onKeyDown={pressOnKey}
            >
              <span className="st-bars">
                {PALETTE_BAR_KEYS.map((key) => (
                  <i key={key} style={{ "--c": HEX_COLOR.test(palette.colors[key] ?? "") ? palette.colors[key] : "transparent" }}></i>
                ))}
              </span>
              {palette.name}
              <button
                type="button"
                className="st-slot-del"
                data-st-mine-del={palette.id}
                aria-label={`Borrar ${palette.name}`}
                title="Borrar"
                onClick={(event) => {
                  event.stopPropagation();
                  deleteSavedPalette(palette.id);
                }}
              >
                <CloseIcon />
              </button>
            </div>
          ))}
          {Array.from({ length: Math.max(0, MIN_PALETTE_SLOTS - mine.length) }, (_, index) => (
            <div key={`ghost-${index}`} className="st-slot is-ghost" aria-hidden="true">
              <span className="st-bars">
                {GHOST_SLOT_BARS.map((bar) => (
                  <i key={bar}></i>
                ))}
              </span>
              <span></span>
            </div>
          ))}
        </div>
      </div>
    </>
  );
};
