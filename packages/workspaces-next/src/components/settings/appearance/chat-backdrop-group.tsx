import { useShallow } from "zustand/react/shallow";
import type { AppearanceGroupProps } from "./appearance-group-props";
import { AppearancePicker } from "./appearance-picker";
import { APPEARANCE_DEFAULTS, CHAT_BACKDROP_URLS, CHAT_BACKDROPS, CHAT_BG_OVERLAYS } from "./appearance-constants";
import { appearanceNumber, appearanceText, useAppearanceStore } from "./appearance-store";
import { RangeInput } from "./range-input";
import { SettingsRowText } from "./settings-row-text";
import "@/styles/chat-backdrop.css";

// Fondo del chat: an image behind the whole thread with an overlay on top (styles/chat-backdrop.css). The preview is
// the same layers in miniature, so the strength sliders show their effect here too.
export const ChatBackdropGroup = ({ isSectionShown }: AppearanceGroupProps) => {
  const { values, setAppearance } = useAppearanceStore(useShallow((state) => ({ values: state.values, setAppearance: state.setAppearance })));
  const backdrop = appearanceText(values, "chatBg");
  const opacity = appearanceNumber(values, "chatBgOpacity");
  const overlay = appearanceText(values, "chatBgOverlay");
  const strength = appearanceNumber(values, "chatBgOverlayStrength");
  const isOn = backdrop !== "off";
  const isTuned = opacity !== APPEARANCE_DEFAULTS.chatBgOpacity || overlay !== APPEARANCE_DEFAULTS.chatBgOverlay || strength !== APPEARANCE_DEFAULTS.chatBgOverlayStrength;
  // Keeps the image, puts intensity and overlay back as they came.
  const reset = () => setAppearance({ chatBgOpacity: APPEARANCE_DEFAULTS.chatBgOpacity, chatBgOverlay: APPEARANCE_DEFAULTS.chatBgOverlay, chatBgOverlayStrength: APPEARANCE_DEFAULTS.chatBgOverlayStrength });
  return (
    <section className="settings-group" data-settings-section="appearance" hidden={!isSectionShown("appearance")}>
      <h2>Fondo del chat</h2>
      <div className="settings-card">
        <div className="settings-row">
          <SettingsRowText label="Imagen de fondo" hint="Va detrás de toda la conversación." />
          <AppearancePicker id="pref-chat-bg" title="Imagen de fondo" srLabel="Imagen de fondo del chat" options={CHAT_BACKDROPS} value={backdrop} onChange={(value) => setAppearance({ chatBg: value })} />
        </div>
        {isOn ? (
          <>
            <div
              className="chat-backdrop-preview"
              data-overlay={overlay}
              style={{ "--chat-bg-url": `url("${CHAT_BACKDROP_URLS[backdrop]}")`, "--chat-bg-opacity": opacity / 100, "--chat-bg-overlay": strength / 100 }}
              aria-hidden="true"
            >
              <span className="chat-backdrop-preview-line is-long" />
              <span className="chat-backdrop-preview-line" />
              <span className="chat-backdrop-preview-line is-short" />
            </div>
            <div className="settings-row">
              <SettingsRowText label="Intensidad de la imagen" hint="Qué tanto se ve. Bájala si distrae al leer." />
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
                <SettingsRowText label="Fuerza del overlay" hint="Cuánto cubre la capa." />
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
