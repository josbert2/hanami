import { NOTICE_SOUND_VOLUME, SOUND_FOR } from "../notify-constants";
import type { NotifyKind } from "../notify-types";

const audioByName = new Map<string, HTMLAudioElement>();

// Mochi's voice for the notice (the Coucou companion's .wav files, served from /sounds).
export const playNoticeSound = (kind: NotifyKind, isEnabled: boolean) => {
  const name = SOUND_FOR[kind];
  if (!isEnabled || !name) return;
  let audio = audioByName.get(name);
  if (!audio) {
    audio = new Audio(`/sounds/${name}.wav`);
    audio.volume = NOTICE_SOUND_VOLUME;
    audioByName.set(name, audio);
  }
  audio.currentTime = 0;
  audio.play().catch(() => {});
};
