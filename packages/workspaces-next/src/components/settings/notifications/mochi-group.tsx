import { useShallow } from "zustand/react/shallow";
import "@/styles/mochi-companion.css";
import type { AppearanceGroupProps } from "@/components/settings/appearance/appearance-group-props";
import { appearanceText, useAppearanceStore } from "@/components/settings/appearance/appearance-store";
import { SettingsRowText } from "@/components/settings/appearance/settings-row-text";
import { SwitchButton } from "@/components/settings/appearance/switch-button";
import { BALL_PRESETS } from "@/vendor/crystalized-ball/CrystalizedBall";
import { MochiPetCard } from "./mochi-pet-card";
import { ProfileTransitionRows } from "./profile-transition-rows";
import { ISLAND_NOTICE_OPTIONS, ISLAND_PLACES, ISLAND_SIZES, MOCHI_EXTRA_SWITCHES } from "./notifications-constants";

const COMPANIONS = [
  { id: "off", label: "Ninguno" },
  { id: "crystal", label: "Esfera cristalina" },
];
const COMPANION_WHEN = [
  { id: "always", label: "Siempre" },
  { id: "active", label: "Solo en marcha" },
];

export const MochiGroup = ({ isSectionShown }: AppearanceGroupProps) => {
  const { values, setAppearance } = useAppearanceStore(useShallow((state) => ({ values: state.values, setAppearance: state.setAppearance })));
  const place = appearanceText(values, "islandPlace") === "corner" ? "corner" : "header";
  const size = appearanceText(values, "islandSize") || "m";
  const isShowingOthers = appearanceText(values, "islandOthers") !== "off";
  const isCompact = appearanceText(values, "islandCompact") === "on";
  const companion = appearanceText(values, "mochiCompanion") || "off";
  const companionPreset = appearanceText(values, "mochiCompanionPreset") || "plasma";
  const companionWhen = appearanceText(values, "mochiCompanionWhen") || "always";
  const isCompanionStateColor = appearanceText(values, "mochiCompanionStateColor") !== "off";
  const segmented = (label: string, current: string, options: { id: string; label: string }[], onPick: (id: string) => void) => (
    <div className="island-size" role="radiogroup" aria-label={label}>
      {options.map((option) => (
        <button key={option.id} type="button" role="radio" aria-checked={current === option.id} aria-pressed={current === option.id} onClick={() => onPick(option.id)}>
          {option.label}
        </button>
      ))}
    </div>
  );
  const switchRow = (key: (typeof MOCHI_EXTRA_SWITCHES)[number]["key"], label: string, hint: string) => {
    const isOn = appearanceText(values, key) !== "off";
    return (
      <div className="settings-row" key={key}>
        <SettingsRowText label={label} hint={hint} />
        <SwitchButton id={`pref-${key}`} label={label} isOn={isOn} onToggle={() => setAppearance({ [key]: isOn ? "off" : "on" })} />
      </div>
    );
  };

  return (
    <>
    <MochiPetCard isSectionShown={isSectionShown} />
    <section className="settings-group" data-settings-section="mochi" hidden={!isSectionShown("mochi")}>
      <h2>Mochi</h2>
      <div className="settings-card">
        <div className="settings-row">
          <SettingsRowText label="Dónde vive Mochi" hint="Arriba en el header, o como burbuja abajo a la derecha del chat que se abre en tarjeta cuando pasa algo." />
          <div className="island-place" role="radiogroup" aria-label="Dónde vive Mochi">
            {ISLAND_PLACES.map((option) => (
              <button key={option.id} type="button" role="radio" className="island-place-option" data-island-place={option.id} aria-checked={place === option.id} onClick={() => setAppearance({ islandPlace: option.id })}>
                <span className={`island-place-art is-${option.id}`}>
                  <i></i>
                  <b></b>
                  <em></em>
                </span>
                {option.label}
              </button>
            ))}
          </div>
        </div>
        <div className="settings-row">
          <SettingsRowText label="Tamaño de Mochi" hint="Mochi, su texto y su tarjeta, arriba o en la esquina." />
          <div className="island-size" role="group" aria-label="Tamaño de Mochi">
            {ISLAND_SIZES.map((option) => (
              <button key={option.id} type="button" data-island-size={option.id} aria-pressed={size === option.id} onClick={() => setAppearance({ islandSize: option.id })}>
                <i style={{ "--d": option.dotPx }}></i>
                {option.label}
              </button>
            ))}
          </div>
        </div>
        <div className="settings-row">
          <SettingsRowText label="Avisos de la isla" hint="Completo: Mochi con el texto de lo que pasa. Compacto: solo Mochi, que lo dice con la cara (destellos al terminar, ! al pedir permiso, ? al preguntar); al pasar el mouse ves el texto y con un clic el detalle." />
          <div className="island-size" role="radiogroup" aria-label="Avisos de la isla">
            {ISLAND_NOTICE_OPTIONS.map((option) => (
              <button key={option.id} type="button" role="radio" aria-checked={isCompact === (option.id === "on")} aria-pressed={isCompact === (option.id === "on")} onClick={() => setAppearance({ islandCompact: option.id })}>
                {option.label}
              </button>
            ))}
          </div>
        </div>
        <div className="settings-row">
          <SettingsRowText label="La isla muestra los otros workspaces" hint="Debajo del que te necesita, lo que está corriendo en los demás. Apagado, solo el que te necesita y el workspace abierto." />
          <SwitchButton id="pref-islandOthers" label="La isla muestra los otros workspaces" isOn={isShowingOthers} onToggle={() => setAppearance({ islandOthers: isShowingOthers ? "off" : "on" })} />
        </div>
        <div className="settings-row">
          <SettingsRowText label="Compañero de Mochi" hint="Una animación al lado de la burbuja de la esquina que reacciona a lo que pasa: crece mientras piensa, chispea con cada paso y toma el color de cómo terminó." />
          {segmented("Compañero de Mochi", companion, COMPANIONS, (id) => setAppearance({ mochiCompanion: id }))}
        </div>
        {companion !== "off" ? (
          <>
            <div className="settings-row is-stacked">
              <SettingsRowText label="Estilo del compañero" hint={place === "corner" ? "El color de base de la esfera." : "Se ve con Mochi en la esquina (Dónde vive Mochi → abajo a la derecha)."} />
              <div className="mochi-companion-presets" role="radiogroup" aria-label="Estilo del compañero">
                {Object.entries(BALL_PRESETS).map(([id, preset]) => (
                  <button key={id} type="button" role="radio" aria-checked={companionPreset === id} onClick={() => setAppearance({ mochiCompanionPreset: id })}>
                    <i style={{ background: preset.color }}></i>
                    {id}
                  </button>
                ))}
              </div>
            </div>
            <div className="settings-row">
              <SettingsRowText label="Cuándo se ve" hint="Siempre (tranquilo en calma) o solo mientras hay algo en marcha." />
              {segmented("Cuándo se ve el compañero", companionWhen, COMPANION_WHEN, (id) => setAppearance({ mochiCompanionWhen: id }))}
            </div>
            <div className="settings-row">
              <SettingsRowText label="Color según el estado" hint="Verde al terminar, ámbar al pedir permiso y rojo si hay un error." />
              <SwitchButton id="pref-mochiCompanionStateColor" label="Color según el estado" isOn={isCompanionStateColor} onToggle={() => setAppearance({ mochiCompanionStateColor: isCompanionStateColor ? "off" : "on" })} />
            </div>
          </>
        ) : null}
        <ProfileTransitionRows />
        {MOCHI_EXTRA_SWITCHES.filter((item) => item.key !== "mochiPet").map((item) => switchRow(item.key, item.label, item.hint))}
      </div>
    </section>
    </>
  );
};
