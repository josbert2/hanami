import { HexFormatWarning } from "./contrast-note";
import { CARD_MOCHI_PX, HEX_COLOR, HEX_INPUT_LENGTH, MIN_CONTRAST, MOCHI_ANIMS, MOCHI_PANEL_KEYS, MOCHI_SWATCHES, STATE_GROUND, STATE_INFO } from "./states-constants";
import { pickStudioMochiColor, setStudioMochi, typeStudioMochiHex } from "./states-store";
import type { StateSettings } from "./states-types";
import { WarnIcon } from "./studio-icons";
import { StudioMochi } from "./studio-mochi";
import { contrastRatio } from "./utils/contrast-ratio";
import { mochiAnimOf } from "./utils/mochi-anim-of";

interface MochiPanelProps {
  prefix: string;
  draft: StateSettings;
  mochiHexDraft: Record<string, string>;
  isUnified: boolean;
}

export const MochiPanel = ({ prefix, draft, mochiHexDraft, isUnified }: MochiPanelProps) => {
  const followLabel = isUnified ? "Color del estado" : "Color de siempre";
  return (
    <>
      <div className="st-sec-h">
        <h3>Mochi</h3>
        <p>{`Color y animación del Mochi de la isla en cada estado. ${isUnified ? "Con colores unificados toma el color del estado." : "Sin unificar, cada estado usa el color de siempre de Mochi."}`}</p>
      </div>
      <div className="st-mgrid">
        {MOCHI_PANEL_KEYS.map((key) => {
          const own = draft.stateMochi[key]?.color;
          const typed = mochiHexDraft[key];
          const isBad = typed !== undefined && typed !== "" && !HEX_COLOR.test(typed);
          const label = STATE_INFO[key]?.label ?? key;
          return (
            <div className="st-mcard" data-k={key} key={key}>
              <div className="st-mbig">
                <StudioMochi name={`${prefix}-${key}`} sizePx={CARD_MOCHI_PX} />
              </div>
              <b>{label}</b>
              <div className="st-mcolors">
                <button type="button" className="st-lcolor is-follow" data-st-mcolor="" aria-pressed={!own} aria-label={followLabel} title={followLabel} onClick={() => pickStudioMochiColor(key, "")}></button>
                {MOCHI_SWATCHES.map((color) => (
                  <button key={color} type="button" className="st-lcolor" data-st-mcolor={color} style={{ "--swatch": color }} aria-pressed={own === color} aria-label={color} title={color} onClick={() => pickStudioMochiColor(key, color)}></button>
                ))}
                <input
                  className="st-hex"
                  data-st-mhex={key}
                  value={typed ?? own ?? ""}
                  placeholder="#RRGGBB"
                  aria-invalid={isBad}
                  aria-label={`Color de Mochi en ${label}, en hex`}
                  spellCheck={false}
                  autoComplete="off"
                  maxLength={HEX_INPUT_LENGTH}
                  onChange={(event) => typeStudioMochiHex(key, event.target.value.trim())}
                />
              </div>
              <div data-st-mhex-msg={key}>
                {isBad ? (
                  <HexFormatWarning />
                ) : own && contrastRatio(own, STATE_GROUND) < MIN_CONTRAST ? (
                  <div className="st-warn">
                    <WarnIcon />
                    Se pierde en la isla. Elige uno más claro.
                  </div>
                ) : null}
              </div>
              <label className="select">
                <span className="visually-hidden">{`Animación en ${label}`}</span>
                <select data-st-manim={key} value={mochiAnimOf(draft, key)} onChange={(event) => setStudioMochi(key, { anim: event.target.value })}>
                  {MOCHI_ANIMS.map(([anim, animText]) => (
                    <option key={anim} value={anim}>
                      {animText}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          );
        })}
      </div>
    </>
  );
};
