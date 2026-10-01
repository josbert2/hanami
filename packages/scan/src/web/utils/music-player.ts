import { computed, signal } from "@preact/signals";
import { LOFITO_ASSETS_URL } from "~web/constants";
import { signalWidgetViews } from "~web/state";
import { signalIsCompanionIslandActive } from "./companion-settings";
import { readLocalStorage, saveLocalStorage } from "./helpers";

export type MusicCategoryId = "lofito" | "lofi-cafe" | "lofi" | "rain" | "sleep";
type NoiseColor = "white" | "pink" | "brown";

interface NoiseRecipe {
  color: NoiseColor;
  lowpassHz: number;
  highpassHz: number;
  gain: number;
}

export interface MusicStation {
  id: string;
  name: string;
  description: string;
  categoryId: MusicCategoryId;
  streamUrl?: string;
  trackUrls?: Array<string>;
  youtubeId?: string;
  isEmbedBlocked?: boolean;
  noise?: NoiseRecipe;
}

export interface FrameRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

interface YoutubePlayerMessage {
  event?: string;
  info?: { playerState?: number } | number;
}

export interface PlaylistPosition {
  trackNumber: number;
  trackCount: number;
}

export interface MusicCategory {
  id: MusicCategoryId;
  label: string;
}

interface MusicPreferences {
  stationId: string;
  volume: number;
  rainLevel: number;
}

interface NoiseChain {
  source: AudioBufferSourceNode;
  gainNode: GainNode;
}

const PREFERENCES_STORAGE_KEY = "react-scan-music-v1";
const NOISE_BUFFER_SECONDS = 6;
const GAIN_RAMP_SECONDS = 0.4;
const GAIN_SMOOTHING_SECONDS = 0.05;
const DEFAULT_VOLUME = 0.6;
const BACKGROUND_RAIN_RECIPE: NoiseRecipe = {
  color: "pink",
  lowpassHz: 7000,
  highpassHz: 500,
  gain: 0.5,
};

const YOUTUBE_EMBED_ORIGIN = "https://www.youtube.com";
const YOUTUBE_PLAYING_STATE = 1;
const YOUTUBE_FRAME_ELEMENT_ID = "react-scan-music-youtube";

export const MUSIC_CATEGORIES: Array<MusicCategory> = [
  { id: "lofito", label: "Lofito" },
  { id: "lofi-cafe", label: "lofi.cafe" },
  { id: "lofi", label: "Lo-fi" },
  { id: "rain", label: "Lluvia" },
  { id: "sleep", label: "Dormir" },
];

const createYoutubeStation = (
  youtubeId: string,
  name: string,
  description: string,
  categoryId: MusicCategoryId,
  isEmbedBlocked = false,
): MusicStation => ({
  id: `youtube-${youtubeId}`,
  name,
  description,
  categoryId,
  youtubeId,
  isEmbedBlocked,
});

const createLofitoPlaylist = (
  folder: string,
  trackCount: number,
  name: string,
  description: string,
): MusicStation => ({
  id: `lofito-${folder}`,
  name,
  description,
  categoryId: "lofito",
  trackUrls: Array.from(
    { length: trackCount },
    (_, trackIndex) => `${LOFITO_ASSETS_URL}/ogtracks/${folder}/${folder}_${trackIndex + 1}.mp3`,
  ),
});

export const MUSIC_STATIONS: Array<MusicStation> = [
  createLofitoPlaylist("chill", 24, "Chill", "24 temas · playlist de Lofito"),
  createLofitoPlaylist("jazzy", 25, "Jazzy", "25 temas · playlist de Lofito"),
  createLofitoPlaylist("sleepy", 19, "Sleepy", "19 temas · playlist de Lofito"),
  createYoutubeStation(
    "1wckb-eWOxw",
    "Jazz lofi radio",
    "Abao in Tokyo · lofi.cafe",
    "lofi-cafe",
    true,
  ),
  createYoutubeStation(
    "5yx6BWlEVcY",
    "Chillhop Radio",
    "Jazzy & lofi hip hop · lofi.cafe",
    "lofi-cafe",
  ),
  createYoutubeStation(
    "lP26UCnoH9s",
    "Coffee Shop Radio",
    "Lofi y jazzy hip-hop · lofi.cafe",
    "lofi-cafe",
    true,
  ),
  createYoutubeStation(
    "7NOSDKb0HlU",
    "Chillhop · study",
    "Beats to study/relax · lofi.cafe",
    "lofi-cafe",
  ),
  createYoutubeStation(
    "tNkZsRW7h2c",
    "Space Ambient",
    "Ambient espacial 24/7 · lofi.cafe",
    "lofi-cafe",
    true,
  ),
  createYoutubeStation(
    "apCom1TeTiA",
    "nourish. radio",
    "Beats to study/chill · lofi.cafe",
    "lofi-cafe",
    true,
  ),
  createYoutubeStation(
    "qH3fETPsqXU",
    "Chill with Taiki",
    "Beats to sleep/relax · lofi.cafe",
    "lofi-cafe",
  ),
  createYoutubeStation("jfKfPfyJRdk", "Lofi Girl", "Beats to relax/study · YouTube", "lofi", true),
  createYoutubeStation("HuFYqnbVbzY", "Lofi Girl · jazz", "Jazz lofi · YouTube", "lofi", true),
  createYoutubeStation("Na0w3Mz46GA", "Lofi Girl · asian", "Asian lofi · YouTube", "lofi", true),
  createYoutubeStation("4xDzrJKXOOY", "Lofi Girl · synthwave", "Synthwave · YouTube", "lofi"),
  {
    id: "laut-lofi",
    name: "Lofi Radio",
    description: "Beats lo-fi para concentrarse · laut.fm",
    categoryId: "lofi",
    streamUrl: "https://lofi.stream.laut.fm/lofi",
  },
  {
    id: "soma-fluid",
    name: "Fluid",
    description: "Hip hop instrumental y soul · SomaFM",
    categoryId: "lofi",
    streamUrl: "https://ice1.somafm.com/fluid-128-mp3",
  },
  {
    id: "soma-groovesalad",
    name: "Groove Salad",
    description: "Downtempo y chill · SomaFM",
    categoryId: "lofi",
    streamUrl: "https://ice1.somafm.com/groovesalad-128-mp3",
  },
  {
    id: "soma-lush",
    name: "Lush",
    description: "Voces suaves y electrónica tranquila · SomaFM",
    categoryId: "lofi",
    streamUrl: "https://ice1.somafm.com/lush-128-mp3",
  },
  {
    id: "rain-soft",
    name: "Lluvia suave",
    description: "Llovizna constante, sin internet",
    categoryId: "rain",
    noise: { color: "pink", lowpassHz: 6000, highpassHz: 400, gain: 0.55 },
  },
  {
    id: "rain-window",
    name: "Lluvia en la ventana",
    description: "Gotas más brillantes y cercanas",
    categoryId: "rain",
    noise: { color: "white", lowpassHz: 9000, highpassHz: 1200, gain: 0.3 },
  },
  {
    id: "rain-storm",
    name: "Tormenta lejana",
    description: "Lluvia grave y profunda",
    categoryId: "rain",
    noise: { color: "brown", lowpassHz: 1400, highpassHz: 60, gain: 0.9 },
  },
  createYoutubeStation(
    "mPZkdNFkNps",
    "Lluvia y truenos",
    "Lluvia fuerte en la ventana · YouTube",
    "rain",
  ),
  createYoutubeStation(
    "28KRPhVzCus",
    "Lofi Girl · sleep",
    "Beats to sleep/chill · YouTube",
    "sleep",
    true,
  ),
  createYoutubeStation(
    "S_MOd40zlYU",
    "Lofi Girl · dark ambient",
    "Música para soñar · YouTube",
    "sleep",
  ),
  {
    id: "soma-dronezone",
    name: "Drone Zone",
    description: "Ambient atmosférico · SomaFM",
    categoryId: "sleep",
    streamUrl: "https://ice1.somafm.com/dronezone-128-mp3",
  },
  {
    id: "soma-deepspace",
    name: "Deep Space One",
    description: "Ambient espacial y profundo · SomaFM",
    categoryId: "sleep",
    streamUrl: "https://ice1.somafm.com/deepspaceone-128-mp3",
  },
  {
    id: "brown-noise",
    name: "Ruido marrón",
    description: "Ruido grave para dormir, sin internet",
    categoryId: "sleep",
    noise: { color: "brown", lowpassHz: 800, highpassHz: 30, gain: 1 },
  },
];

const storedPreferences = readLocalStorage<MusicPreferences>(PREFERENCES_STORAGE_KEY);

export const signalMusicStationId = /* @__PURE__ */ signal(
  storedPreferences?.stationId ?? MUSIC_STATIONS[0].id,
);
export const signalMusicVolume = /* @__PURE__ */ signal(
  storedPreferences?.volume ?? DEFAULT_VOLUME,
);
export const signalRainLevel = /* @__PURE__ */ signal(storedPreferences?.rainLevel ?? 0);
export const signalIsMusicPlaying = /* @__PURE__ */ signal(false);
export const signalIsMusicLoading = /* @__PURE__ */ signal(false);
export const signalMusicError = /* @__PURE__ */ signal<string | null>(null);
export const signalPlaylistPosition = /* @__PURE__ */ signal<PlaylistPosition | null>(null);
export const signalIsMusicMiniStatusVisible = /* @__PURE__ */ computed(
  () =>
    signalIsMusicPlaying.value &&
    signalWidgetViews.value.view === "none" &&
    !signalIsCompanionIslandActive.value,
);

let audioElement: HTMLAudioElement | null = null;
let audioContext: AudioContext | null = null;
let stationNoise: NoiseChain | null = null;
let backgroundRain: NoiseChain | null = null;
let youtubeFrame: HTMLIFrameElement | null = null;
let isYoutubeListenerAttached = false;
let playlistQueue: Array<string> = [];
let playlistIndex = 0;
const noiseBuffers = new Map<NoiseColor, AudioBuffer>();

const savePreferences = () =>
  saveLocalStorage<MusicPreferences>(PREFERENCES_STORAGE_KEY, {
    stationId: signalMusicStationId.value,
    volume: signalMusicVolume.value,
    rainLevel: signalRainLevel.value,
  });

const PLAYABLE_STATIONS = MUSIC_STATIONS.filter((station) => !station.isEmbedBlocked);

export const getCurrentStation = () =>
  PLAYABLE_STATIONS.find((station) => station.id === signalMusicStationId.value) ??
  PLAYABLE_STATIONS[0];

export const openStationOnYoutube = (station: MusicStation) =>
  window.open(`https://www.youtube.com/watch?v=${station.youtubeId}`, "_blank", "noopener");

const getAudioContext = () => {
  audioContext ??= new AudioContext();
  if (audioContext.state === "suspended") void audioContext.resume();
  return audioContext;
};

// Pink uses Paul Kellet's filter and brown integrates white noise; both stay roughly within [-1, 1].
const createNoiseBuffer = (context: AudioContext, color: NoiseColor) => {
  const cachedBuffer = noiseBuffers.get(color);
  if (cachedBuffer) return cachedBuffer;
  const sampleCount = context.sampleRate * NOISE_BUFFER_SECONDS;
  const buffer = context.createBuffer(1, sampleCount, context.sampleRate);
  const samples = buffer.getChannelData(0);
  const pinkState = [0, 0, 0, 0, 0, 0, 0];
  let lastBrown = 0;
  for (let sampleIndex = 0; sampleIndex < sampleCount; sampleIndex++) {
    const white = Math.random() * 2 - 1;
    if (color === "white") {
      samples[sampleIndex] = white;
    } else if (color === "pink") {
      pinkState[0] = 0.99886 * pinkState[0] + white * 0.0555179;
      pinkState[1] = 0.99332 * pinkState[1] + white * 0.0750759;
      pinkState[2] = 0.969 * pinkState[2] + white * 0.153852;
      pinkState[3] = 0.8665 * pinkState[3] + white * 0.3104856;
      pinkState[4] = 0.55 * pinkState[4] + white * 0.5329522;
      pinkState[5] = -0.7616 * pinkState[5] - white * 0.016898;
      const pinkSum = pinkState.reduce((sum, value) => sum + value, 0);
      samples[sampleIndex] = (pinkSum + white * 0.5362) * 0.11;
      pinkState[6] = white * 0.115926;
    } else {
      lastBrown = (lastBrown + 0.02 * white) / 1.02;
      samples[sampleIndex] = lastBrown * 3.5;
    }
  }
  noiseBuffers.set(color, buffer);
  return buffer;
};

const startNoise = (recipe: NoiseRecipe, level: number): NoiseChain => {
  const context = getAudioContext();
  const source = context.createBufferSource();
  source.buffer = createNoiseBuffer(context, recipe.color);
  source.loop = true;
  const highpass = context.createBiquadFilter();
  highpass.type = "highpass";
  highpass.frequency.value = recipe.highpassHz;
  const lowpass = context.createBiquadFilter();
  lowpass.type = "lowpass";
  lowpass.frequency.value = recipe.lowpassHz;
  const gainNode = context.createGain();
  gainNode.gain.setValueAtTime(0, context.currentTime);
  gainNode.gain.linearRampToValueAtTime(
    recipe.gain * level,
    context.currentTime + GAIN_RAMP_SECONDS,
  );
  source.connect(highpass).connect(lowpass).connect(gainNode).connect(context.destination);
  source.start();
  return { source, gainNode };
};

const stopNoise = (chain: NoiseChain | null) => {
  if (!chain || !audioContext) return;
  chain.gainNode.gain.cancelScheduledValues(audioContext.currentTime);
  chain.gainNode.gain.setValueAtTime(chain.gainNode.gain.value, audioContext.currentTime);
  chain.gainNode.gain.linearRampToValueAtTime(0, audioContext.currentTime + GAIN_RAMP_SECONDS);
  chain.source.stop(audioContext.currentTime + GAIN_RAMP_SECONDS);
};

const getAudioElement = () => {
  if (audioElement) return audioElement;
  audioElement = new Audio();
  audioElement.preload = "none";
  audioElement.addEventListener("playing", () => {
    signalIsMusicLoading.value = false;
    signalMusicError.value = null;
  });
  audioElement.addEventListener("waiting", () => {
    signalIsMusicLoading.value = true;
  });
  audioElement.addEventListener("ended", () => {
    if (playlistQueue.length) stepPlaylist(1);
  });
  audioElement.addEventListener("error", () => {
    if (!audioElement?.getAttribute("src")) return;
    signalIsMusicLoading.value = false;
    signalMusicError.value = playlistQueue.length
      ? "No se pudo cargar este tema. Pasa al siguiente."
      : "No se pudo conectar con la radio. Prueba otra estación.";
  });
  return audioElement;
};

const sendYoutubeCommand = (command: string, commandArguments: Array<unknown> = []) =>
  youtubeFrame?.contentWindow?.postMessage(
    JSON.stringify({ event: "command", func: command, args: commandArguments }),
    YOUTUBE_EMBED_ORIGIN,
  );

const readYoutubePlayerState = (message: YoutubePlayerMessage) => {
  if (typeof message.info === "number") return message.info;
  return message.info?.playerState;
};

const handleYoutubeMessage = (event: MessageEvent) => {
  if (event.origin !== YOUTUBE_EMBED_ORIGIN || typeof event.data !== "string") return;
  let message: YoutubePlayerMessage;
  try {
    message = JSON.parse(event.data);
  } catch {
    return;
  }
  if (message.event === "onError") {
    signalIsMusicLoading.value = false;
    signalMusicError.value = "Esta transmisión de YouTube no está disponible. Prueba otra.";
    return;
  }
  if (readYoutubePlayerState(message) === YOUTUBE_PLAYING_STATE) {
    signalIsMusicLoading.value = false;
    sendYoutubeCommand("setVolume", [Math.round(signalMusicVolume.value * 100)]);
  }
};

const getOverlayRoot = () => document.querySelector("#react-scan-root")?.shadowRoot ?? null;

const startYoutube = (youtubeId: string) => {
  const overlayRoot = getOverlayRoot();
  if (!overlayRoot) return;
  if (!isYoutubeListenerAttached) {
    window.addEventListener("message", handleYoutubeMessage);
    isYoutubeListenerAttached = true;
  }
  const frame = document.createElement("iframe");
  frame.id = YOUTUBE_FRAME_ELEMENT_ID;
  frame.title = "Reproductor de música";
  frame.allow = "autoplay; encrypted-media";
  frame.src = `${YOUTUBE_EMBED_ORIGIN}/embed/${youtubeId}?autoplay=1&enablejsapi=1&controls=0&playsinline=1&rel=0&modestbranding=1&origin=${encodeURIComponent(window.location.origin)}`;
  frame.addEventListener("load", () => {
    frame.contentWindow?.postMessage(JSON.stringify({ event: "listening" }), YOUTUBE_EMBED_ORIGIN);
  });
  youtubeFrame = frame;
  placeYoutubeFrame(null);
  overlayRoot.appendChild(frame);
};

// HACK: YouTube pauses players that are display:none, so a hidden frame stays 1px and transparent instead.
export const placeYoutubeFrame = (frameRect: FrameRect | null) => {
  if (!youtubeFrame) return;
  const isVisible = frameRect !== null;
  Object.assign(youtubeFrame.style, {
    position: "fixed",
    zIndex: "2147483647",
    border: "0",
    borderRadius: "6px",
    left: `${frameRect?.left ?? 0}px`,
    top: `${frameRect?.top ?? 0}px`,
    width: `${frameRect?.width ?? 1}px`,
    height: `${frameRect?.height ?? 1}px`,
    opacity: isVisible ? "1" : "0",
    pointerEvents: isVisible ? "auto" : "none",
  });
};

const shuffleTracks = (trackUrls: Array<string>) => {
  const shuffledTracks = [...trackUrls];
  for (let trackIndex = shuffledTracks.length - 1; trackIndex > 0; trackIndex--) {
    const swapIndex = Math.floor(Math.random() * (trackIndex + 1));
    [shuffledTracks[trackIndex], shuffledTracks[swapIndex]] = [
      shuffledTracks[swapIndex],
      shuffledTracks[trackIndex],
    ];
  }
  return shuffledTracks;
};

const playAudioSource = (sourceUrl: string, blockedMessage: string) => {
  const audio = getAudioElement();
  audio.src = sourceUrl;
  audio.volume = signalMusicVolume.value;
  signalIsMusicLoading.value = true;
  audio.play().catch(() => {
    signalIsMusicLoading.value = false;
    signalIsMusicPlaying.value = false;
    signalMusicError.value = blockedMessage;
  });
};

const playPlaylistTrack = () => {
  signalPlaylistPosition.value = {
    trackNumber: playlistIndex + 1,
    trackCount: playlistQueue.length,
  };
  signalMusicError.value = null;
  playAudioSource(
    playlistQueue[playlistIndex],
    "El navegador bloqueó el audio. Toca play otra vez.",
  );
};

const stepPlaylist = (direction: 1 | -1) => {
  playlistIndex = (playlistIndex + direction + playlistQueue.length) % playlistQueue.length;
  playPlaylistTrack();
};

const stopCurrentSource = () => {
  youtubeFrame?.remove();
  youtubeFrame = null;
  if (audioElement) {
    audioElement.pause();
    audioElement.removeAttribute("src");
    audioElement.load();
  }
  stopNoise(stationNoise);
  stationNoise = null;
  playlistQueue = [];
  signalPlaylistPosition.value = null;
};

export const pauseMusic = () => {
  stopCurrentSource();
  stopNoise(backgroundRain);
  backgroundRain = null;
  signalIsMusicPlaying.value = false;
  signalIsMusicLoading.value = false;
};

export const playMusic = () => {
  const station = getCurrentStation();
  stopCurrentSource();
  signalMusicError.value = null;
  signalIsMusicPlaying.value = true;
  updateMediaSession(station);
  if (signalRainLevel.value > 0 && !backgroundRain) {
    backgroundRain = startNoise(BACKGROUND_RAIN_RECIPE, signalRainLevel.value);
  }
  if (station.noise) {
    signalIsMusicLoading.value = false;
    stationNoise = startNoise(station.noise, signalMusicVolume.value);
    return;
  }
  if (station.youtubeId) {
    signalIsMusicLoading.value = true;
    startYoutube(station.youtubeId);
    return;
  }
  if (station.trackUrls) {
    playlistQueue = shuffleTracks(station.trackUrls);
    playlistIndex = 0;
    playPlaylistTrack();
    return;
  }
  playAudioSource(station.streamUrl ?? "", "El navegador bloqueó el audio. Toca play otra vez.");
};

export const toggleMusic = () => (signalIsMusicPlaying.value ? pauseMusic() : playMusic());

export const selectStation = (stationId: string) => {
  signalMusicStationId.value = stationId;
  savePreferences();
  playMusic();
};

export const skipStation = (direction: 1 | -1) => {
  if (playlistQueue.length) {
    stepPlaylist(direction);
    return;
  }
  const currentIndex = PLAYABLE_STATIONS.indexOf(getCurrentStation());
  const nextIndex =
    (currentIndex + direction + PLAYABLE_STATIONS.length) % PLAYABLE_STATIONS.length;
  selectStation(PLAYABLE_STATIONS[nextIndex].id);
};

const updateMediaSession = (station: MusicStation) => {
  if (!("mediaSession" in navigator)) return;
  navigator.mediaSession.metadata = new MediaMetadata({
    title: station.name,
    artist: station.description,
    album: "react-scan · música para trabajar",
  });
  navigator.mediaSession.setActionHandler("play", playMusic);
  navigator.mediaSession.setActionHandler("pause", pauseMusic);
  navigator.mediaSession.setActionHandler("nexttrack", () => skipStation(1));
  navigator.mediaSession.setActionHandler("previoustrack", () => skipStation(-1));
};

export const setMusicVolume = (volume: number) => {
  signalMusicVolume.value = volume;
  savePreferences();
  if (audioElement) audioElement.volume = volume;
  sendYoutubeCommand("setVolume", [Math.round(volume * 100)]);
  const station = getCurrentStation();
  if (stationNoise && station.noise && audioContext) {
    stationNoise.gainNode.gain.setTargetAtTime(
      station.noise.gain * volume,
      audioContext.currentTime,
      GAIN_SMOOTHING_SECONDS,
    );
  }
};

export const setRainLevel = (rainLevel: number) => {
  signalRainLevel.value = rainLevel;
  savePreferences();
  if (!signalIsMusicPlaying.value) return;
  if (rainLevel === 0) {
    stopNoise(backgroundRain);
    backgroundRain = null;
    return;
  }
  if (!backgroundRain) {
    backgroundRain = startNoise(BACKGROUND_RAIN_RECIPE, rainLevel);
    return;
  }
  if (audioContext) {
    backgroundRain.gainNode.gain.setTargetAtTime(
      BACKGROUND_RAIN_RECIPE.gain * rainLevel,
      audioContext.currentTime,
      GAIN_SMOOTHING_SECONDS,
    );
  }
};
