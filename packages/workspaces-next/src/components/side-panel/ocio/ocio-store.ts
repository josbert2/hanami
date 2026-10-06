import { create } from "zustand";
import { readStoredJson } from "@/utils/read-stored-json";
import { writeStored } from "../utils/write-stored";
import {
  DEFAULT_MUSIC,
  DEFAULT_VIDEO,
  DEFAULT_WATER,
  MUSIC_STORAGE_KEY,
  VIDEO_STORAGE_KEY,
  WATER_STORAGE_KEY,
} from "./ocio-constants";
import type { MusicSettings, ParsedVideo, VideoSettings, WaterSettings } from "./ocio-types";

export interface VideoPlayerSnapshot {
  version: number;
  video: ParsedVideo | null;
  isAutoplay: boolean;
  resumeAt: number;
  isMuted: boolean;
  isLooping: boolean;
}

interface OcioState {
  music: MusicSettings;
  isPlaying: boolean;
  hasPlayed: boolean;
  water: WaterSettings;
  waterTick: number;
  video: VideoSettings;
  videoLabelFilter: string | null;
  player: VideoPlayerSnapshot;
  setMusic: (patch: Partial<MusicSettings>) => void;
  setWater: (patch: Partial<WaterSettings>) => void;
  setVideo: (patch: Partial<VideoSettings>, options?: { isQuiet?: boolean }) => void;
}

const readSettings = <Settings extends object>(key: string, fallback: Settings): Settings => ({
  ...fallback,
  ...readStoredJson<Partial<Settings>>(key, {}),
});
const today = () => new Date().toDateString();
const initialWater = () => {
  const water = readSettings(WATER_STORAGE_KEY, DEFAULT_WATER);
  return water.day === today() ? water : { ...water, day: today(), cups: 0 };
};

const initialVideo = () => {
  const video = readSettings(VIDEO_STORAGE_KEY, DEFAULT_VIDEO);
  return { ...video, positions: video.positions ?? {} };
};

// Ocio's settings (Música, Agua, Video), remembered in this browser only. The ambience mixer starts silent each time
// (browsers won't autoplay it anyway).
export const useOcioStore = create<OcioState>((set, get) => ({
  music: { ...readSettings(MUSIC_STORAGE_KEY, DEFAULT_MUSIC), effects: {} },
  isPlaying: false,
  hasPlayed: false,
  water: initialWater(),
  waterTick: 0,
  video: initialVideo(),
  videoLabelFilter: null,
  player: {
    version: 0,
    video: null,
    isAutoplay: false,
    resumeAt: 0,
    isMuted: false,
    isLooping: false,
  },
  setMusic: (patch) => {
    const music = { ...get().music, ...patch };
    writeStored(MUSIC_STORAGE_KEY, music);
    set({ music });
  },
  setWater: (patch) => {
    const water = { ...get().water, ...patch };
    writeStored(WATER_STORAGE_KEY, water);
    set({ water });
  },
  setVideo: (patch, { isQuiet = false } = {}) => {
    const video = { ...get().video, ...patch };
    if (!isQuiet) writeStored(VIDEO_STORAGE_KEY, video);
    set({ video });
  },
}));

export const saveVideoNow = () => writeStored(VIDEO_STORAGE_KEY, useOcioStore.getState().video);
export const todayLabel = today;
