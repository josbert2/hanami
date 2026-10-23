import { create } from "zustand";
import { gatherUrl } from "@/components/views/office/gather-images";
import { onOfficeHydrated, persistOffice } from "./office-sync";

// The office's sounds: soft steps while you walk (synthesised, no file), a ding when an agent finishes, a chime when
// one needs you, and lo-fi in the focus room. Files live in the asset bank (gather/sounds, from the Medios library).
const SOUND_KEY = "lens-office-sound";
const EFFECT_VOLUME = 0.35;
const MUSIC_VOLUME = 0.22;
const MUSIC_FADE_MS = 900;
const MUSIC_TRACKS = ["sounds/lofi-study.mp3", "sounds/lofi-sleepy-cat.mp3"];

interface SoundState {
  isOn: boolean;
  toggle: () => void;
}

const readSound = () => {
  try {
    return localStorage.getItem(SOUND_KEY) !== "off";
  } catch {
    return true;
  }
};

export const useOfficeSoundStore = create<SoundState>((set, get) => ({
  isOn: readSound(),
  toggle: () => {
    const isOn = !get().isOn;
    persistOffice(SOUND_KEY, isOn ? "on" : "off");
    if (!isOn) stopMusic();
    set({ isOn });
  },
}));

onOfficeHydrated(() => useOfficeSoundStore.setState({ isOn: readSound() }));

const isOn = () => useOfficeSoundStore.getState().isOn;

export const playEffect = (name: "done" | "needs-you") => {
  if (!isOn()) return;
  const audio = new Audio(gatherUrl(`sounds/${name}.mp3`));
  audio.volume = EFFECT_VOLUME;
  void audio.play().catch(() => {});
};

let context: AudioContext | null = null;

// A soft step: a short burst of low-passed noise.
export const playStep = () => {
  if (!isOn()) return;
  try {
    context ??= new AudioContext();
    const length = Math.floor(context.sampleRate * 0.05);
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let index = 0; index < length; index++) data[index] = (Math.random() * 2 - 1) * (1 - index / length) ** 2;
    const source = context.createBufferSource();
    source.buffer = buffer;
    const filter = context.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 700;
    const gain = context.createGain();
    gain.gain.value = 0.12;
    source.connect(filter).connect(gain).connect(context.destination);
    source.start();
  } catch {}
};

let music: HTMLAudioElement | null = null;
let fadeTimer = 0;

const fadeTo = (audio: HTMLAudioElement, target: number, then?: () => void) => {
  window.clearInterval(fadeTimer);
  const steps = 12;
  const start = audio.volume;
  let step = 0;
  fadeTimer = window.setInterval(() => {
    step++;
    audio.volume = Math.max(0, Math.min(1, start + ((target - start) * step) / steps));
    if (step >= steps) {
      window.clearInterval(fadeTimer);
      then?.();
    }
  }, MUSIC_FADE_MS / steps);
};

export const startMusic = () => {
  if (!isOn() || music) return;
  const track = MUSIC_TRACKS[Math.floor(Math.random() * MUSIC_TRACKS.length)] ?? MUSIC_TRACKS[0] ?? "";
  music = new Audio(gatherUrl(track));
  music.loop = true;
  music.volume = 0;
  void music.play().catch(() => {});
  fadeTo(music, MUSIC_VOLUME);
};

export const stopMusic = () => {
  const playing = music;
  if (!playing) return;
  music = null;
  fadeTo(playing, 0, () => playing.pause());
};
