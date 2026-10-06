import type {
  MusicSettings,
  NoiseSettings,
  Station,
  VideoSettings,
  WaterSettings,
} from "./ocio-types";

const LOFITO_ASSETS_URL = "https://pub-0f8ed9369cd240529d7b35eac377f1f9.r2.dev";
const playlist = (folder: string, count: number, name: string): Station => ({
  id: `lofito-${folder}`,
  name,
  note: `${count} temas · Lofito`,
  group: "Lofito",
  tracks: Array.from(
    { length: count },
    (_, index) => `${LOFITO_ASSETS_URL}/ogtracks/${folder}/${folder}_${index + 1}.mp3`,
  ),
});
const youtube = (
  id: string,
  name: string,
  note: string,
  group: string,
  blocked = false,
): Station => ({ id: `yt-${id}`, name, note, group, youtubeId: id, blocked });
const stream = (id: string, name: string, note: string, group: string, url: string): Station => ({
  id,
  name,
  note,
  group,
  stream: url,
});
const noise = (
  id: string,
  name: string,
  note: string,
  group: string,
  settings: NoiseSettings,
): Station => ({ id, name, note, group, noise: settings });

export const STATIONS: Station[] = [
  playlist("chill", 24, "Chill"),
  playlist("jazzy", 25, "Jazzy"),
  playlist("sleepy", 19, "Sleepy"),
  youtube("5yx6BWlEVcY", "Chillhop Radio", "Jazzy y lofi hip hop · YouTube", "Radios"),
  youtube("7NOSDKb0HlU", "Chillhop · study", "Beats para estudiar · YouTube", "Radios"),
  youtube("qH3fETPsqXU", "Chill with Taiki", "Para dormir o relajarse · YouTube", "Radios"),
  youtube("4xDzrJKXOOY", "Lofi Girl · synthwave", "Synthwave · YouTube", "Radios"),
  youtube("jfKfPfyJRdk", "Lofi Girl", "Se abre en YouTube", "Radios", true),
  stream("laut-lofi", "Lofi Radio", "laut.fm", "Radios", "https://lofi.stream.laut.fm/lofi"),
  stream(
    "soma-groovesalad",
    "Groove Salad",
    "Downtempo · SomaFM",
    "Radios",
    "https://ice1.somafm.com/groovesalad-128-mp3",
  ),
  stream(
    "soma-fluid",
    "Fluid",
    "Hip hop instrumental · SomaFM",
    "Radios",
    "https://ice1.somafm.com/fluid-128-mp3",
  ),
  stream(
    "soma-lush",
    "Lush",
    "Electrónica suave · SomaFM",
    "Radios",
    "https://ice1.somafm.com/lush-128-mp3",
  ),
  noise("rain-soft", "Lluvia suave", "Sin internet", "Lluvia y sueño", {
    color: "pink",
    lowpass: 6000,
    highpass: 400,
    gain: 0.55,
  }),
  noise("rain-window", "Lluvia en la ventana", "Sin internet", "Lluvia y sueño", {
    color: "white",
    lowpass: 9000,
    highpass: 1200,
    gain: 0.3,
  }),
  noise("rain-storm", "Tormenta lejana", "Sin internet", "Lluvia y sueño", {
    color: "brown",
    lowpass: 1400,
    highpass: 60,
    gain: 0.9,
  }),
  stream(
    "soma-dronezone",
    "Drone Zone",
    "Ambient · SomaFM",
    "Lluvia y sueño",
    "https://ice1.somafm.com/dronezone-128-mp3",
  ),
  noise("brown-noise", "Ruido marrón", "Para dormir · sin internet", "Lluvia y sueño", {
    color: "brown",
    lowpass: 800,
    highpass: 30,
    gain: 1,
  }),
];

export const RAIN_NOISE: NoiseSettings = {
  color: "pink",
  lowpass: 6000,
  highpass: 400,
  gain: 0.55,
};

export const MUSIC_STORAGE_KEY = "lens-ws-music";
export const WATER_STORAGE_KEY = "lens-ws-water";
export const VIDEO_STORAGE_KEY = "lens-ws-video";

export const DEFAULT_MUSIC: MusicSettings = {
  stationId: STATIONS[0]?.id ?? "",
  volume: 60,
  rain: 0,
  sceneId: "seoul-outside",
  night: false,
  weather: false,
  tab: "stations",
  track: 0,
  effects: {},
};
export const DEFAULT_WATER: WaterSettings = {
  interval: 60,
  last: Date.now(),
  day: new Date().toDateString(),
  cups: 0,
  goal: 8,
  snoozeUntil: 0,
  skipWhenWaiting: true,
};
export const DEFAULT_VIDEO: VideoSettings = {
  url: "",
  muted: false,
  loop: false,
  history: [],
  positions: {},
};

export const PERCENT = 100;
export const MINUTE_MS = 60_000;
export const NOISE_BUFFER_SECONDS = 4;
export const BROWN_NOISE_BOOST = 3.5;
export const YOUTUBE_VOLUME_DELAY_MS = 600;
export const SET_MIX_LEVEL = 50;

export const WATER_CHECK_MS = 30_000;
export const WATER_SNOOZE_MS = 10 * MINUTE_MS;
export const WATER_RENOTIFY_MS = 5 * MINUTE_MS;
export const WATER_HOUR_MINUTES = 60;
export const WATER_HOUR_AND_HALF_MINUTES = 90;
export const WATER_RING_CIRCUMFERENCE = 276.5;
export const WATER_INTERVALS: [number, string][] = [
  [30, "30 min"],
  [60, "1 h"],
  [0, "No"],
];
export const WATER_GOALS = [6, 8, 10];

export const VIDEO_HISTORY_LIMIT = 12;
export const VIDEO_SHORT_NAME_CHARS = 40;
export const VIDEO_RESUME_MIN_S = 10;
export const VIDEO_RESUME_TAIL_S = 15;
export const VIDEO_POSITION_SAVE_MS = 4000;
export const YOUTUBE_LISTEN_RETRY_MS = 1500;
export const SECONDS_PER_HOUR = 3600;
export const SECONDS_PER_MINUTE = 60;
export const VIDEO_LABEL_COLORS: Record<string, string> = {
  Música: "#f472b6",
  Tutorial: "#3b9eff",
  Podcast: "#f5a524",
  Charla: "#a78bfa",
  Noticias: "#22d3ee",
  Entretenimiento: "#3dd68c",
  Otro: "#a3a3a3",
};
export const MUSIC_TABS: [string, string][] = [
  ["stations", "Estaciones"],
  ["scenes", "Escenas"],
  ["ambience", "Ambiente"],
];
