import { LOFITO_EFFECTS, LOFITO_SETS } from "@legacy-ui/ocio/lofito-catalog.js";
import { notify } from "@/components/notify/notify";
import {
  BROWN_NOISE_BOOST,
  NOISE_BUFFER_SECONDS,
  PERCENT,
  RAIN_NOISE,
  SET_MIX_LEVEL,
  STATIONS,
  YOUTUBE_VOLUME_DELAY_MS,
} from "./ocio-constants";
import { useOcioStore } from "./ocio-store";
import type { NoiseSettings, SceneWithSet, Station } from "./ocio-types";

interface NoiseNodes {
  source: AudioBufferSourceNode;
  amp: GainNode;
  gain: number;
}

const PINK_WEIGHTS = {
  first: [0.99765, 0.099046],
  second: [0.963, 0.2965164],
  third: [0.57, 1.0526913],
  white: 0.1848,
  scale: 0.11,
} as const;
const BROWN_STEP = 0.02;
const BROWN_DECAY = 1.02;

// The music keeps playing on any surface (and with the pane closed): it lives here, outside React, like the legacy
// Ocio module. YouTube plays in a 1 px see-through host on <body>.
let audioContext: AudioContext | null = null;
let audio: HTMLAudioElement | null = null;
let noiseNodes: NoiseNodes | null = null;
let rainNodes: NoiseNodes | null = null;
let youtubeHost: HTMLDivElement | null = null;
const effectAudio = new Map<string, HTMLAudioElement>();

export const ALL_SCENES: SceneWithSet[] = LOFITO_SETS.flatMap((set) =>
  set.scenes.map((scene) => ({ ...scene, set })),
);
export const currentStation = (): Station =>
  STATIONS.find((candidate) => candidate.id === useOcioStore.getState().music.stationId) ??
  STATIONS[0] ?? { id: "", name: "", note: "", group: "" };
export const currentScene = (sceneId: string) =>
  ALL_SCENES.find((scene) => scene.id === sceneId) ?? ALL_SCENES[0];
export const stationLabel = (station: Station, track: number) =>
  station.tracks ? `${station.name} · tema ${track + 1}` : station.name;

const contextOf = () => (audioContext ??= new AudioContext());
const audioOf = () => {
  if (audio) return audio;
  audio = new Audio();
  audio.preload = "none";
  audio.addEventListener("ended", () => currentStation().tracks && nextStation(1));
  return audio;
};
const youtubeHostOf = () => {
  if (youtubeHost) return youtubeHost;
  youtubeHost = document.createElement("div");
  youtubeHost.className = "ocio-yt-host";
  document.body.append(youtubeHost);
  return youtubeHost;
};

const noiseBuffer = (color: NoiseSettings["color"]) => {
  const context = contextOf();
  const buffer = context.createBuffer(
    1,
    context.sampleRate * NOISE_BUFFER_SECONDS,
    context.sampleRate,
  );
  const data = buffer.getChannelData(0);
  let last = 0;
  let pinkFirst = 0;
  let pinkSecond = 0;
  let pinkThird = 0;
  for (let index = 0; index < data.length; index += 1) {
    const white = Math.random() * 2 - 1;
    if (color === "brown") {
      last = (last + BROWN_STEP * white) / BROWN_DECAY;
      data[index] = last * BROWN_NOISE_BOOST;
    } else if (color === "pink") {
      pinkFirst = PINK_WEIGHTS.first[0] * pinkFirst + white * PINK_WEIGHTS.first[1];
      pinkSecond = PINK_WEIGHTS.second[0] * pinkSecond + white * PINK_WEIGHTS.second[1];
      pinkThird = PINK_WEIGHTS.third[0] * pinkThird + white * PINK_WEIGHTS.third[1];
      data[index] =
        (pinkFirst + pinkSecond + pinkThird + white * PINK_WEIGHTS.white) * PINK_WEIGHTS.scale;
    } else data[index] = white;
  }
  return buffer;
};

const startNoise = (
  { color, lowpass, highpass, gain }: NoiseSettings,
  level: number,
): NoiseNodes => {
  const context = contextOf();
  const source = context.createBufferSource();
  source.buffer = noiseBuffer(color);
  source.loop = true;
  const low = context.createBiquadFilter();
  low.type = "lowpass";
  low.frequency.value = lowpass;
  const high = context.createBiquadFilter();
  high.type = "highpass";
  high.frequency.value = highpass;
  const amp = context.createGain();
  amp.gain.value = gain * level;
  source.connect(high).connect(low).connect(amp).connect(context.destination);
  source.start();
  return { source, amp, gain };
};
const stopNodes = (nodes: NoiseNodes | null) => {
  try {
    nodes?.source.stop();
  } catch {}
};
const youtubeCommand = (func: string, args: unknown[] = []) =>
  youtubeHost
    ?.querySelector("iframe")
    ?.contentWindow?.postMessage(JSON.stringify({ event: "command", func, args }), "*");

export const applyVolume = () => {
  const { volume } = useOcioStore.getState().music;
  const level = volume / PERCENT;
  if (audio) audio.volume = level;
  if (noiseNodes) noiseNodes.amp.gain.value = noiseNodes.gain * level;
  youtubeCommand("setVolume", [volume]);
};

export const applyRain = () => {
  const { music, isPlaying } = useOcioStore.getState();
  if (music.rain > 0 && isPlaying) {
    if (!rainNodes) rainNodes = startNoise(RAIN_NOISE, music.rain / PERCENT);
    else rainNodes.amp.gain.value = RAIN_NOISE.gain * (music.rain / PERCENT);
  } else if (rainNodes) {
    stopNodes(rainNodes);
    rainNodes = null;
  }
};

const stopAll = () => {
  audio?.pause();
  stopNodes(noiseNodes);
  noiseNodes = null;
  if (youtubeHost) youtubeHost.innerHTML = "";
};

export const play = () => {
  const station = currentStation();
  const { music } = useOcioStore.getState();
  stopAll();
  if (station.blocked) {
    window.open(`https://www.youtube.com/watch?v=${station.youtubeId}`, "_blank", "noopener");
    useOcioStore.setState({ isPlaying: false });
    return;
  }
  useOcioStore.setState({ isPlaying: true, hasPlayed: true });
  if (station.tracks) {
    const player = audioOf();
    player.src = station.tracks[music.track % station.tracks.length] ?? "";
    player
      .play()
      .catch(() =>
        notify({
          kind: "error",
          title: "No se pudo reproducir",
          body: "El navegador bloqueó el audio: toca play otra vez.",
        }),
      );
  } else if (station.stream) {
    const player = audioOf();
    player.src = station.stream;
    player
      .play()
      .catch(() =>
        notify({ kind: "error", title: "La radio no responde", body: "Prueba otra estación." }),
      );
  } else if (station.youtubeId) {
    const iframe = document.createElement("iframe");
    iframe.src = `https://www.youtube.com/embed/${station.youtubeId}?autoplay=1&enablejsapi=1&controls=0&origin=${encodeURIComponent(location.origin)}`;
    iframe.allow = "autoplay; encrypted-media";
    iframe.title = station.name;
    iframe.addEventListener("load", () => window.setTimeout(applyVolume, YOUTUBE_VOLUME_DELAY_MS));
    youtubeHostOf().replaceChildren(iframe);
  } else if (station.noise) noiseNodes = startNoise(station.noise, music.volume / PERCENT);
  applyVolume();
  applyRain();
};

export const pause = () => {
  useOcioStore.setState({ isPlaying: false });
  stopAll();
  applyRain();
};

export const togglePlay = () => (useOcioStore.getState().isPlaying ? pause() : play());

export const nextStation = (step = 1) => {
  const station = currentStation();
  const { music, isPlaying, setMusic } = useOcioStore.getState();
  if (station.tracks)
    setMusic({ track: (music.track + step + station.tracks.length) % station.tracks.length });
  else {
    const list = STATIONS.filter((candidate) => !candidate.blocked);
    const index = list.findIndex((candidate) => candidate.id === station.id);
    setMusic({
      stationId: list[(index + step + list.length) % list.length]?.id ?? music.stationId,
      track: 0,
    });
  }
  if (isPlaying) play();
};

export const setEffect = (effectId: string, level: number) => {
  const { music, setMusic } = useOcioStore.getState();
  setMusic({ effects: { ...music.effects, [effectId]: level } });
  let player = effectAudio.get(effectId);
  if (level > 0) {
    const effect = LOFITO_EFFECTS.find((candidate) => candidate.id === effectId);
    if (!player && effect) {
      player = new Audio(effect.url);
      player.loop = true;
      effectAudio.set(effectId, player);
    }
    if (!player) return;
    player.volume = level / PERCENT;
    if (player.paused) player.play().catch(() => {});
  } else player?.pause();
};

export const applySetMix = (setId: string | null) => {
  const set = LOFITO_SETS.find((candidate) => candidate.id === setId);
  for (const effect of LOFITO_EFFECTS)
    setEffect(effect.id, set?.effectIds.includes(effect.id) ? SET_MIX_LEVEL : 0);
};
