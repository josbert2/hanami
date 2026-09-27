import { signal } from "@preact/signals";
import { type SoundName, play, sounds } from "cuelume";
import { AGENTATION_SOUND_DEFAULT_VOLUME } from "~web/constants";
import { readLocalStorage, saveLocalStorage } from "~web/utils/helpers";

export type SoundEvent = "sent" | "working" | "done" | "error";

export interface SoundEventOption {
  id: SoundEvent;
  title: string;
  hint: string;
}

export interface SoundPreference {
  isEnabled: boolean;
  volume: number;
  cues: Record<SoundEvent, SoundName>;
}

const SOUND_PREFERENCE_STORAGE_KEY = "react-scan-agentation-sounds-v1";

export const SOUND_EVENT_OPTIONS: Array<SoundEventOption> = [
  { id: "sent", title: "Enviada", hint: "Al mandar anotaciones a una sesión" },
  { id: "working", title: "Trabajando", hint: "Cuando una sesión toma una anotación" },
  { id: "done", title: "Hecho", hint: "Cuando una anotación queda resuelta" },
  { id: "error", title: "Error", hint: "Cuando se pierde la conexión con el MCP" },
];

export const SOUND_NAMES = Object.keys(sounds) as Array<SoundName>;

const DEFAULT_SOUND_PREFERENCE: SoundPreference = {
  isEnabled: true,
  volume: AGENTATION_SOUND_DEFAULT_VOLUME,
  cues: { sent: "arrival", working: "loading", done: "success", error: "error" },
};

const storedPreference = readLocalStorage<Partial<SoundPreference>>(SOUND_PREFERENCE_STORAGE_KEY);

export const signalSoundPreference = /* @__PURE__ */ signal<SoundPreference>({
  ...DEFAULT_SOUND_PREFERENCE,
  ...storedPreference,
  cues: { ...DEFAULT_SOUND_PREFERENCE.cues, ...storedPreference?.cues },
});

export const setSoundPreference = (preferenceChange: Partial<SoundPreference>) => {
  signalSoundPreference.value = { ...signalSoundPreference.value, ...preferenceChange };
  saveLocalStorage(SOUND_PREFERENCE_STORAGE_KEY, signalSoundPreference.value);
};

export const setSoundCue = (soundEvent: SoundEvent, soundName: SoundName) =>
  setSoundPreference({ cues: { ...signalSoundPreference.value.cues, [soundEvent]: soundName } });

export const previewSound = (soundName: SoundName) => {
  try {
    play(soundName, { volume: signalSoundPreference.value.volume });
  } catch {
    // Audio can be blocked until the first user gesture; a missed cue is harmless.
  }
};

export const playEventSound = (soundEvent: SoundEvent) => {
  const { isEnabled, cues } = signalSoundPreference.value;
  if (isEnabled) previewSound(cues[soundEvent]);
};
