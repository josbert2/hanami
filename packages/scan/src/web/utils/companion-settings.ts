import { signal } from "@preact/signals";
import {
  COMPANION_CHARACTER_STORAGE_KEY,
  COMPANION_ISLAND_MODE_STORAGE_KEY,
  COMPANION_PREVIEW_MS,
  COMPANION_SIMULATION_MS,
  COMPANION_SOUND_STORAGE_KEY,
  COMPANION_WATER_STORAGE_KEY,
} from "~web/constants";
import { readLocalStorage, saveLocalStorage } from "./helpers";

export type IslandMode = "always" | "requests" | "never";
export type CompanionCharacter = "local" | "iris";
// Minutes between water reminders; 0 turns them off.
export type WaterReminderMinutes = 0 | 30 | 60;

interface CompanionSoundSettings {
  isEnabled: boolean;
  // 0…1 in the settings; the engine maps it to its own range.
  volume: number;
}

interface CompanionPreview {
  state: string;
  until: number;
}

export const signalIslandMode = /* @__PURE__ */ signal<IslandMode>(
  readLocalStorage<IslandMode>(COMPANION_ISLAND_MODE_STORAGE_KEY) ?? "always",
);
export const signalCompanionCharacter = /* @__PURE__ */ signal<CompanionCharacter>(
  readLocalStorage<CompanionCharacter>(COMPANION_CHARACTER_STORAGE_KEY) ?? "local",
);
export const signalCompanionSound = /* @__PURE__ */ signal<CompanionSoundSettings>(
  readLocalStorage<CompanionSoundSettings>(COMPANION_SOUND_STORAGE_KEY) ?? {
    isEnabled: false,
    volume: 0.6,
  },
);
export const signalWaterReminder = /* @__PURE__ */ signal<WaterReminderMinutes>(
  readLocalStorage<WaterReminderMinutes>(COMPANION_WATER_STORAGE_KEY) ?? 60,
);

export const setWaterReminder = (minutes: WaterReminderMinutes) => {
  signalWaterReminder.value = minutes;
  saveLocalStorage(COMPANION_WATER_STORAGE_KEY, minutes);
};

// A state shown for a few seconds from the settings, over whatever Claude is doing.
export const signalCompanionPreview = /* @__PURE__ */ signal<CompanionPreview | null>(null);

export const setIslandMode = (mode: IslandMode) => {
  signalIslandMode.value = mode;
  saveLocalStorage(COMPANION_ISLAND_MODE_STORAGE_KEY, mode);
};

export const setCompanionCharacter = (character: CompanionCharacter) => {
  signalCompanionCharacter.value = character;
  saveLocalStorage(COMPANION_CHARACTER_STORAGE_KEY, character);
};

export const setCompanionSound = (sound: CompanionSoundSettings) => {
  signalCompanionSound.value = sound;
  saveLocalStorage(COMPANION_SOUND_STORAGE_KEY, sound);
};

// A view shown with sample data from the settings, to try the island without real requests.
export const signalIslandSimulation = /* @__PURE__ */ signal<string | null>(null);
let simulationTimeoutId = 0;
export const simulateIslandView = (view: string | null) => {
  window.clearTimeout(simulationTimeoutId);
  signalIslandSimulation.value = view;
  if (view) {
    simulationTimeoutId = window.setTimeout(() => {
      signalIslandSimulation.value = null;
    }, COMPANION_SIMULATION_MS);
  }
};

let previewTimeoutId = 0;
export const previewCompanionState = (state: string) => {
  window.clearTimeout(previewTimeoutId);
  signalCompanionPreview.value = { state, until: Date.now() + COMPANION_PREVIEW_MS };
  previewTimeoutId = window.setTimeout(() => {
    signalCompanionPreview.value = null;
  }, COMPANION_PREVIEW_MS);
};
