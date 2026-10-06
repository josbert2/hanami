import type { LofitoScene, LofitoSet } from "@legacy-ui/ocio/lofito-catalog.js";

export interface NoiseSettings {
  color: "pink" | "white" | "brown";
  lowpass: number;
  highpass: number;
  gain: number;
}

export interface Station {
  id: string;
  name: string;
  note: string;
  group: string;
  tracks?: string[];
  youtubeId?: string;
  blocked?: boolean;
  stream?: string;
  noise?: NoiseSettings;
}

export type MusicTab = "stations" | "scenes" | "ambience";

export interface MusicSettings {
  stationId: string;
  volume: number;
  rain: number;
  sceneId: string;
  night: boolean;
  weather: boolean;
  tab: MusicTab;
  track: number;
  effects: Record<string, number>;
}

export interface WaterSettings {
  interval: number;
  last: number;
  day: string;
  cups: number;
  goal: number;
  snoozeUntil: number;
  skipWhenWaiting: boolean;
  notifiedAt?: number;
}

export interface VideoPosition {
  time: number;
  duration: number;
  at: number;
}

export interface VideoHistoryEntry {
  url: string;
  kind: ParsedVideo["kind"];
  id?: string;
  source?: string;
  label: string;
  short: string;
  at: number;
  title?: string;
  author?: string;
  labelState?: "pending" | "done" | "";
}

export interface VideoSettings {
  url: string;
  muted: boolean;
  loop: boolean;
  clean?: boolean;
  history: VideoHistoryEntry[];
  positions: Record<string, VideoPosition>;
}

export interface ParsedVideo {
  kind: "youtube" | "vimeo" | "file";
  id?: string;
  label: string;
  url: string;
  key: string;
  linkStart: number;
}

export interface SceneWithSet extends LofitoScene {
  set: LofitoSet;
}
