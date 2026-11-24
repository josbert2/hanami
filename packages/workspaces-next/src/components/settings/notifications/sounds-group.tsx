import { useRef } from "react";
import { useShallow } from "zustand/react/shallow";
import { playCue } from "@/components/notify/utils/play-cue";
import { KIT_FOR_CUE, kitPref, playUiSound, UI_ACTIONS, UI_SOUNDS } from "@/components/notify/utils/ui-sounds";
import "@/styles/ui-sounds.css";
import type { AppearanceGroupProps } from "@/components/settings/appearance/appearance-group-props";
import { type AppearanceKey, appearanceNumber, appearanceText, useAppearanceStore } from "@/components/settings/appearance/appearance-store";
import { SettingsRowText } from "@/components/settings/appearance/settings-row-text";
import { SwitchButton } from "@/components/settings/appearance/switch-button";
import { useNativeChange } from "@/components/settings/appearance/use-native-change";
import { rangeFill } from "@/components/settings/appearance/utils/range-fill";
import { SOUND_EVENTS, SOUND_STYLE_OPTIONS, SOUND_VOLUME_MAX, SOUND_VOLUME_MIN, SOUND_VOLUME_STEP } from "./notifications-constants";
import { NotifySwitch } from "./notify-switch";
import { useNotifySwitches } from "./use-notify-switches";

const playSample = () => playCue("finished", { force: true });
const flip = (value: string) => (value === "off" ? "on" : "off");

const PlayIcon = () => (
  <svg viewBox="0 0 24 24" width="13" height="13">
    <path d="M8 5v14l11-7z"></path>
  </svg>
);

export const SoundsGroup = ({ isSectionShown }: AppearanceGroupProps) => {
  const { values, setAppearance } = useAppearanceStore(useShallow((state) => ({ values: state.values, setAppearance: state.setAppearance })));
  const switches = useNotifySwitches();
  const volumeRef = useRef<HTMLInputElement>(null);
  useNativeChange(volumeRef, playSample);
  const isOn = appearanceText(values, "sounds") !== "off";
  const volume = appearanceNumber(values, "soundVolume");
  const soundStyle = appearanceText(values, "soundStyle");
  const isHiddenOnly = appearanceText(values, "soundHidden") === "on";
  const isUiOn = appearanceText(values, "soundUi") !== "off";
  const isKit = soundStyle === "kit";

  const toggleSounds = () => {
    setAppearance({ sounds: isOn ? "off" : "on" });
    playSample();
  };

  return (
    <section className="settings-group" data-settings-section="notifications" hidden={!isSectionShown("notifications")}>
      <h2>Sonidos</h2>
      <div className="settings-card">
        <div className="settings-row">
          <SettingsRowText label="Sonidos" hint="Un aviso corto según lo que pase. Elige cuáles, cómo suenan y qué tan fuerte." />
          <SwitchButton id="pref-sounds" label="Sonidos" isOn={isOn} onToggle={toggleSounds} />
        </div>
        <div className="settings-row">
          <SettingsRowText label="Sonidos de Mochi" hint="Un sonido distinto para cada momento." />
          <NotifySwitch notifyKey="sounds" label="Sonidos de Mochi" isOn={switches.isOn("sounds")} onToggle={() => switches.toggle("sounds")} />
        </div>
        <div className={isOn ? "sound-settings" : "sound-settings is-off"} id="sound-settings">
          <div className="sound-line">
            <span className="sound-line-label">Volumen</span>
            <div className="range-field">
              <output id="sound-volume-out">{`${volume}%`}</output>
              <input
                type="range"
                id="sound-volume"
                ref={volumeRef}
                min={SOUND_VOLUME_MIN}
                max={SOUND_VOLUME_MAX}
                step={SOUND_VOLUME_STEP}
                value={volume}
                aria-label="Volumen"
                style={{ "--fill": rangeFill(volume, SOUND_VOLUME_MIN, SOUND_VOLUME_MAX) }}
                onChange={(event) => setAppearance({ soundVolume: Number(event.target.value) })}
              />
            </div>
          </div>
          <div className="sound-line">
            <span className="sound-line-label">Cómo suena</span>
            <div className="sound-styles" id="sound-styles">
              {SOUND_STYLE_OPTIONS.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  className="sound-style"
                  data-sound-style={option.id}
                  aria-pressed={soundStyle === option.id}
                  onClick={() => {
                    setAppearance({ soundStyle: option.id });
                    playSample();
                  }}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>
          <div className="sound-events" id="sound-events">
            {SOUND_EVENTS.map((event) => {
              const isEventOn = appearanceText(values, event.pref) !== "off";
              return (
                <div className="sound-event" key={event.kind}>
                  <div>
                    <b>{event.label}</b>
                    <span>{event.hint}</span>
                  </div>
                  {isKit ? (
                    <select
                      className="sound-kit-pick"
                      aria-label={`Sonido de ${event.label}`}
                      value={appearanceText(values, kitPref(event.kind) as AppearanceKey) || KIT_FOR_CUE[event.kind]}
                      onChange={(change) => {
                        setAppearance({ [kitPref(event.kind)]: change.target.value });
                        playUiSound(change.target.value);
                      }}
                    >
                      {UI_SOUNDS.map((sound) => (
                        <option key={sound.id} value={sound.id}>
                          {sound.label} · {sound.group}
                        </option>
                      ))}
                    </select>
                  ) : null}
                  <button type="button" className="sound-try" data-sound-try={event.kind} aria-label={`Probar ${event.label}`} title="Probar" onClick={() => playCue(event.kind, { force: true })}>
                    <PlayIcon />
                  </button>
                  <button type="button" className="switch" data-sound-pref={event.pref} role="switch" aria-checked={isEventOn} aria-label={event.label} onClick={() => setAppearance({ [event.pref]: flip(appearanceText(values, event.pref)) })}>
                    <i></i>
                  </button>
                </div>
              );
            })}
          </div>
          <div className="sound-line">
            <span className="sound-line-label">
              Sonidos de interfaz<small>Al tocar botones, interruptores, pestañas, menús y enlaces</small>
            </span>
            <SwitchButton id="sound-ui" label="Sonidos de interfaz" isOn={isUiOn} onToggle={() => setAppearance({ soundUi: isUiOn ? "off" : "on" })} />
          </div>
          {isUiOn ? (
            <div className="sound-ui-actions" data-no-ui-sound>
              {UI_ACTIONS.map((action) => (
                <button key={action.label} type="button" onClick={() => playUiSound(action.sound)}>
                  <b>{action.label}</b>
                  <span>{UI_SOUNDS.find((sound) => sound.id === action.sound)?.label}</span>
                </button>
              ))}
            </div>
          ) : null}
          {isKit ? (
            <div className="sound-kit" data-no-ui-sound>
              <span className="sound-line-label">El kit · 30 sonidos</span>
              <div className="sound-kit-grid">
                {UI_SOUNDS.map((sound) => (
                  <button key={sound.id} type="button" title={sound.group} onClick={() => playUiSound(sound.id)}>
                    <PlayIcon />
                    {sound.label}
                  </button>
                ))}
              </div>
            </div>
          ) : null}
          <div className="sound-line">
            <span className="sound-line-label">
              Solo en segundo plano<small>Callado mientras miras la app</small>
            </span>
            <SwitchButton id="sound-hidden" label="Solo en segundo plano" isOn={isHiddenOnly} onToggle={() => setAppearance({ soundHidden: isHiddenOnly ? "off" : "on" })} />
          </div>
        </div>
      </div>
    </section>
  );
};
