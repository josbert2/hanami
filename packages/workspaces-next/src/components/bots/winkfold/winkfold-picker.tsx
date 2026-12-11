import { useEffect, useRef, useState } from "react";
import { ALL_AVATARS, Avatar } from "@/vendor/winkfold/index.js";
import { CloseIcon } from "../bot-icons";
import {
  WINKFOLD_COLOR_LABELS,
  WINKFOLD_COLORS,
  WINKFOLD_DEFAULTS,
  WINKFOLD_MOTIONS,
  WINKFOLD_PACKS,
  WINKFOLD_SHAPES,
  formatWinkfoldMascot,
  isWinkfoldMascot,
  parseWinkfoldMascot,
  winkfoldProps,
  type WinkfoldMascot,
  type WinkfoldPack,
} from "./winkfold-mascot";
import "@/styles/winkfold-picker.css";

interface WinkfoldPickerProps {
  /** The bot's current mascot: a Winkfold one opens on it, any other starts from the defaults. */
  mascot?: string | null;
  botName: string;
  botColor?: string;
  onPick: (mascot: string) => void;
  onClose: () => void;
}

const PALETTE_SWATCHES: Record<string, readonly string[]> = {
  sunny: ["#F2B562", "#EE774D", "#F4D35E"],
  vivid: ["#108DFB", "#743FE5", "#FA167F"],
  pastel: ["#FFD6A5", "#9BF6FF", "#BDB2FF"],
  editorial: ["#E6CCB2", "#B08968", "#A3B18A"],
  ocean: ["#0077B6", "#00B4D8", "#90E0EF"],
  candy: ["#FF5D8F", "#A06CD5", "#F9C74F"],
  earth: ["#DDA15E", "#606C38", "#9A8C98"],
  mono: ["#18181B", "#71717A", "#D4D4D8"],
  boring: ["#92A1C6", "#F0AB3D", "#C271B4"],
};

// Winkfold's whole library for a bot's face (MIT, vendor/winkfold): the six packs, a face chosen by hand or from the
// bot's name, and every option the library has (shape, palette, motion, interactive). Opens on top of the create
// dialog or the bot panel; «Usar» hands back the mascot string, nothing is saved here.
export const WinkfoldPicker = ({ mascot, botName, botColor, onPick, onClose }: WinkfoldPickerProps) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [choice, setChoice] = useState<WinkfoldMascot>(() => (mascot && isWinkfoldMascot(mascot) ? parseWinkfoldMascot(mascot) : WINKFOLD_DEFAULTS));
  const [tab, setTab] = useState<WinkfoldPack>(choice.pack);
  const set = (changes: Partial<WinkfoldMascot>) => setChoice((current) => ({ ...current, ...changes }));
  const faces = ALL_AVATARS.filter((avatar) => tab === "all" || avatar.pack === tab);
  const name = botName.trim() || "Bot nuevo";
  const shared = { shape: choice.shape, ...(choice.colors === "original" ? {} : { colors: choice.colors === "bot" ? [botColor ?? "#d4f36b"] : choice.colors }) };

  useEffect(() => {
    dialogRef.current?.showModal();
  }, []);

  return (
    <dialog
      ref={dialogRef}
      className="wf-picker"
      aria-labelledby="wf-picker-title"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === dialogRef.current) onClose();
      }}
    >
      <button type="button" className="wf-picker-close" onClick={onClose} aria-label="Cerrar">
        <CloseIcon />
      </button>
      <header className="wf-picker-head">
        <h2 id="wf-picker-title">Avatar de Winkfold</h2>
        <p>118 avatares animados en 6 colecciones. Elige uno, o deja que salga del nombre.</p>
      </header>

      <div className="wf-picker-body">
        <aside className="wf-picker-side">
          <div className="wf-picker-preview">
            <Avatar {...winkfoldProps(choice, name, botColor)} size={136} interactive={choice.interactive} title={false} />
          </div>
          <p className="wf-picker-caption">{choice.slug ? ALL_AVATARS.find((avatar) => avatar.id === `${choice.pack}/${choice.slug}`)?.name : `Del nombre «${name}»`}</p>

          <fieldset className="wf-picker-field">
            <legend>Forma</legend>
            <div className="wf-picker-segment">
              {WINKFOLD_SHAPES.map((shape) => (
                <button key={shape.id} type="button" aria-pressed={choice.shape === shape.id} onClick={() => set({ shape: shape.id })}>
                  {shape.label}
                </button>
              ))}
            </div>
          </fieldset>

          <fieldset className="wf-picker-field">
            <legend>Colores</legend>
            <div className="wf-picker-palettes">
              {WINKFOLD_COLORS.map((colors) => (
                <button key={colors} type="button" aria-pressed={choice.colors === colors} title={WINKFOLD_COLOR_LABELS[colors]} onClick={() => set({ colors })}>
                  <span className="wf-picker-dots" aria-hidden="true">
                    {colors === "original" ? <i className="is-original" /> : (colors === "bot" ? [botColor ?? "#d4f36b"] : PALETTE_SWATCHES[colors] ?? []).map((color) => <i key={color} style={{ background: color }} />)}
                  </span>
                  {WINKFOLD_COLOR_LABELS[colors]}
                </button>
              ))}
            </div>
          </fieldset>

          <fieldset className="wf-picker-field">
            <legend>Movimiento</legend>
            <div className="wf-picker-segment">
              {WINKFOLD_MOTIONS.map((motion) => (
                <button key={motion.id} type="button" aria-pressed={choice.motion === motion.id} onClick={() => set({ motion: motion.id })}>
                  {motion.label}
                </button>
              ))}
            </div>
          </fieldset>

          <label className="wf-picker-toggle">
            <span>
              <b>Interactivo</b>
              <em>Ojos que siguen el cursor, reacciones al clic, inclinación</em>
            </span>
            <input type="checkbox" role="switch" checked={choice.interactive} onChange={(event) => set({ interactive: event.target.checked })} />
          </label>
        </aside>

        <section className="wf-picker-main">
          <div className="wf-picker-tabs" role="tablist" aria-label="Colección">
            {WINKFOLD_PACKS.map((pack) => (
              <button key={pack.id} type="button" role="tab" aria-selected={tab === pack.id} onClick={() => setTab(pack.id)}>
                {pack.label}
                <span>{pack.id === "all" ? ALL_AVATARS.length : ALL_AVATARS.filter((avatar) => avatar.pack === pack.id).length}</span>
              </button>
            ))}
          </div>
          <div className="wf-picker-grid" role="listbox" aria-label="Avatares">
            <button type="button" role="option" aria-selected={!choice.slug && choice.pack === tab} className="wf-picker-face is-name" onClick={() => set({ pack: tab, slug: null })} title="Cambia solo con el nombre del bot">
              <Avatar name={name} variant={tab} {...shared} size={56} motion="hover" title={false} />
              <span>Del nombre</span>
            </button>
            {faces.map((avatar) => (
              <button key={avatar.id} type="button" role="option" aria-selected={choice.slug === avatar.slug && choice.pack === avatar.pack} className="wf-picker-face" title={avatar.name} onClick={() => set({ pack: avatar.pack, slug: avatar.slug })}>
                <Avatar avatar={avatar.id} {...shared} size={56} motion="hover" title={false} />
                <span>{avatar.name}</span>
              </button>
            ))}
          </div>
        </section>
      </div>

      <footer className="wf-picker-foot">
        <span>Winkfold · MIT</span>
        <button type="button" className="wf-picker-cancel" onClick={onClose}>
          Cancelar
        </button>
        <button type="button" className="wf-picker-use" onClick={() => onPick(formatWinkfoldMascot(choice))}>
          Usar este avatar
        </button>
      </footer>
    </dialog>
  );
};
