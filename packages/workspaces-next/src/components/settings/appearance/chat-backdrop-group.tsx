import { useShallow } from "zustand/react/shallow";
import type { AppearanceGroupProps } from "./appearance-group-props";
import { AppearancePicker } from "./appearance-picker";
import { APPEARANCE_DEFAULTS, CHAT_BACKDROP_URLS, CHAT_BACKDROPS, CHAT_BACKDROPS_MINECRAFT, CHAT_BG_EVERY, CHAT_BG_OVERLAYS } from "./appearance-constants";
import { appearanceNumber, appearanceText, useAppearanceStore } from "./appearance-store";
import { RangeInput } from "./range-input";
import { useChatBackdropRandom } from "./use-chat-backdrop-rotation";
import { SettingsRowText } from "./settings-row-text";
import { SwitchButton } from "./switch-button";
import { useSpacesWelcome } from "@/components/spaces/spaces-welcome";
import "@/styles/chat-backdrop.css";

// Shuffle (Iconsax outline).
const ShuffleIcon = () => (
  <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M2 18h2.5c1.6 0 3.1-.8 4-2.1l4.9-7.3c.9-1.3 2.4-2.1 4-2.1H22M20 4l2 2-2 2M2 6h2.5c1.6 0 3.1.8 4 2.1l.6.9M22 18h-4.6c-1.6 0-3.1-.8-4-2.1l-.6-.9M20 20l2-2-2-2" />
  </svg>
);

// Fondo del chat: an image behind the whole thread with an overlay on top (styles/chat-backdrop.css). The preview is
// the same layers in miniature, so the strength sliders show their effect here too.
export const ChatBackdropGroup = ({ isSectionShown }: AppearanceGroupProps) => {
  const { values, setAppearance } = useAppearanceStore(useShallow((state) => ({ values: state.values, setAppearance: state.setAppearance })));
  const backdrop = appearanceText(values, "chatBg");
  const opacity = appearanceNumber(values, "chatBgOpacity");
  const overlay = appearanceText(values, "chatBgOverlay");
  const strength = appearanceNumber(values, "chatBgOverlayStrength");
  const isOn = backdrop !== "off";
  const isSpacesOn = appearanceText(values, "spacesWelcome") === "on";
  const openSpaces = useSpacesWelcome((state) => state.open);
  const isRandom = backdrop === "random";
  const everyMinutes = appearanceNumber(values, "chatBgEvery");
  const randomUrl = useChatBackdropRandom((state) => state.url);
  const nextRandom = useChatBackdropRandom((state) => state.next);
  const previewUrl = isRandom ? randomUrl : CHAT_BACKDROP_URLS[backdrop];
  const isTuned = opacity !== APPEARANCE_DEFAULTS.chatBgOpacity || overlay !== APPEARANCE_DEFAULTS.chatBgOverlay || strength !== APPEARANCE_DEFAULTS.chatBgOverlayStrength;
  // Keeps the image, puts intensity and overlay back as they came.
  const reset = () => setAppearance({ chatBgOpacity: APPEARANCE_DEFAULTS.chatBgOpacity, chatBgOverlay: APPEARANCE_DEFAULTS.chatBgOverlay, chatBgOverlayStrength: APPEARANCE_DEFAULTS.chatBgOverlayStrength });
  return (
    <section className="settings-group" data-settings-section="general" hidden={!isSectionShown("general")}>
      <h2>Fondo</h2>
      <div className="settings-card">
        <div className="settings-row">
          <SettingsRowText label="Bienvenida Spaces" hint="Al abrir la app, un cielo de estrellas con tus workspaces flotando." />
          <div className="chat-backdrop-every">
            <button type="button" className="welcome-bg-reset" onClick={openSpaces}>
              Ver ahora
            </button>
            <SwitchButton id="pref-spaces-welcome" label="Bienvenida Spaces" isOn={isSpacesOn} onToggle={() => setAppearance({ spacesWelcome: isSpacesOn ? "off" : "on" })} />
          </div>
        </div>
        <div className="settings-row">
          <SettingsRowText label="Imagen de fondo" />
          <AppearancePicker id="pref-chat-bg" title="Imagen de fondo" srLabel="Imagen de fondo del chat" options={CHAT_BACKDROPS} value={backdrop} onChange={(value) => setAppearance({ chatBg: value })} />
        </div>
        <div className="chat-backdrop-grid" role="radiogroup" aria-label="Minecraft en ASCII">
          <button type="button" role="radio" aria-checked={isRandom} className="afk-wall-tile" onClick={() => setAppearance({ chatBg: "random" })}>
            <span className="afk-wall-thumb chat-backdrop-random">
              <ShuffleIcon />
            </span>
            Aleatorio
          </button>
          {[{ id: "ascii", label: "ASCII oscuro" }, ...CHAT_BACKDROPS_MINECRAFT].map(({ id, label }) => (
            <button type="button" role="radio" key={id} aria-checked={backdrop === id} className="afk-wall-tile" onClick={() => setAppearance({ chatBg: id })}>
              <span className="afk-wall-thumb" style={{ backgroundImage: `url("${CHAT_BACKDROP_URLS[id]}")` }} />
              {label}
            </button>
          ))}
        </div>
        {isOn ? (
          <>
            <div
              className="chat-backdrop-preview"
              data-overlay={overlay}
              style={{ "--chat-bg-url": `url("${previewUrl}")`, "--chat-bg-opacity": opacity / 100, "--chat-bg-overlay": strength / 100 }}
              aria-hidden="true"
            >
              <span className="chat-backdrop-preview-line is-long" />
              <span className="chat-backdrop-preview-line" />
              <span className="chat-backdrop-preview-line is-short" />
            </div>
            {isRandom ? (
              <div className="settings-row">
                <SettingsRowText label="Cambiar cada" hint="Elige otra imagen al azar cada tanto." />
                <div className="chat-backdrop-every">
                  <AppearancePicker id="pref-chat-bg-every" title="Cambiar cada" srLabel="Cada cuánto cambia el fondo" options={CHAT_BG_EVERY} value={String(everyMinutes)} onChange={(value) => setAppearance({ chatBgEvery: Number(value) })} />
                  <button type="button" className="welcome-bg-reset" onClick={nextRandom}>
                    Otra ahora
                  </button>
                </div>
              </div>
            ) : null}
            <div className="settings-row">
              <SettingsRowText label="Intensidad de la imagen" hint="Bájala si distrae al leer." />
              <div className="range-field">
                <output>{`${opacity}%`}</output>
                <RangeInput id="pref-chat-bg-opacity" min={10} max={100} step={5} value={opacity} onValue={(value) => setAppearance({ chatBgOpacity: value })} />
              </div>
            </div>
            <div className="settings-row">
              <SettingsRowText label="Overlay" hint="Una capa encima de la imagen para que el texto se lea bien." />
              <AppearancePicker id="pref-chat-bg-overlay" title="Overlay" srLabel="Overlay del fondo" options={CHAT_BG_OVERLAYS} value={overlay} onChange={(value) => setAppearance({ chatBgOverlay: value })} />
            </div>
            {overlay !== "none" ? (
              <div className="settings-row">
                <SettingsRowText label="Fuerza del overlay" />
                <div className="range-field">
                  <output>{`${strength}%`}</output>
                  <RangeInput id="pref-chat-bg-overlay-strength" min={0} max={100} step={5} value={strength} onValue={(value) => setAppearance({ chatBgOverlayStrength: value })} />
                </div>
              </div>
            ) : null}
            <div className="settings-row">
              <SettingsRowText label="Restablecer" hint="Intensidad y overlay vuelven a como venían; la imagen se queda." />
              <button type="button" className="welcome-bg-reset" disabled={!isTuned} onClick={reset}>
                Restablecer
              </button>
            </div>
          </>
        ) : null}
      </div>
    </section>
  );
};
