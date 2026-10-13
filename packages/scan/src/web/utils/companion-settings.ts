import { computed, signal } from "@preact/signals";
import {
  BOTTOM_BAR_SHOWN_STORAGE_KEY,
  COMPANION_CHARACTER_STORAGE_KEY,
  COMPANION_ISLAND_MODE_STORAGE_KEY,
  COMPANION_PREVIEW_MS,
  COMPANION_SHOWN_STORAGE_KEY,
  COMPANION_SIMULATION_MS,
  COMPANION_SOUND_STORAGE_KEY,
  COMPANION_WATER_STORAGE_KEY,
  COMPANION_ISLAND_NOTICE_STORAGE_KEY,
} from "~web/constants";
import { readLocalStorage, saveLocalStorage } from "./helpers";
import { isEmbeddedInMobileLab } from "./is-embedded-in-mobile-lab";

export type IslandMode = "always" | "requests" | "never";
export type IslandNotice = "full" | "compact";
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
export const signalIsCompanionShown = /* @__PURE__ */ signal<boolean>(
  readLocalStorage<boolean>(COMPANION_SHOWN_STORAGE_KEY) ?? true,
);

export const setCompanionShown = (isShown: boolean) => {
  signalIsCompanionShown.value = isShown;
  saveLocalStorage(COMPANION_SHOWN_STORAGE_KEY, isShown);
};

// Whether the island is on the page at all: it then takes over the ready mockups and the music player.
export const signalIsCompanionIslandActive = /* @__PURE__ */ computed(
  () =>
    signalIsCompanionShown.value && signalIslandMode.value !== "never" && !isEmbeddedInMobileLab(),
);

// With the island on, the lens's bottom bar can stay out of the way; it still shows for a view opened from the island.
export const signalIsBottomBarShown = /* @__PURE__ */ signal<boolean>(
  readLocalStorage<boolean>(BOTTOM_BAR_SHOWN_STORAGE_KEY) ?? false,
);

export const setBottomBarShown = (isShown: boolean) => {
  signalIsBottomBarShown.value = isShown;
  saveLocalStorage(BOTTOM_BAR_SHOWN_STORAGE_KEY, isShown);
};

export const signalIsBottomBarHidden = /* @__PURE__ */ computed(
  () => signalIsCompanionIslandActive.value && !signalIsBottomBarShown.value,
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

export const signalIslandNotice = /* @__PURE__ */ signal<IslandNotice>(
  readLocalStorage<IslandNotice>(COMPANION_ISLAND_NOTICE_STORAGE_KEY) ?? "full",
);

export const setIslandNotice = (notice: IslandNotice) => {
  signalIslandNotice.value = notice;
  saveLocalStorage(COMPANION_ISLAND_NOTICE_STORAGE_KEY, notice);
};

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

// ?lens-isla=<view>, ?lens-estado=<state> or ?lens-emote=<emote> keeps the island on that effect for good
// (re-applied when it closes on its own), so a gallery of iframes can show every effect at once.
const PIN_REAPPLY_MS = 1000;
const PIN_EMOTE_EVERY_MS = 2500;
export const pinIslandFromUrl = (playEmote: (emote: string) => void) => {
  const params = new URLSearchParams(window.location.search);
  const view = params.get("lens-isla");
  const state = params.get("lens-estado");
  const emote = params.get("lens-emote");
  if (!view && !state && !emote) return;
  const intervalId = window.setInterval(() => {
    if (view && signalIslandSimulation.peek() !== view) signalIslandSimulation.value = view;
    if (state && signalCompanionPreview.peek()?.state !== state) {
      signalCompanionPreview.value = { state, until: Number.MAX_SAFE_INTEGER };
    }
  }, PIN_REAPPLY_MS);
  const emoteIntervalId = emote ? window.setInterval(() => playEmote(emote), PIN_EMOTE_EVERY_MS) : 0;
  return () => {
    window.clearInterval(intervalId);
    window.clearInterval(emoteIntervalId);
  };
};

let previewTimeoutId = 0;
export const previewCompanionState = (state: string) => {
  window.clearTimeout(previewTimeoutId);
  signalCompanionPreview.value = { state, until: Date.now() + COMPANION_PREVIEW_MS };
  previewTimeoutId = window.setTimeout(() => {
    signalCompanionPreview.value = null;
  }, COMPANION_PREVIEW_MS);
};
