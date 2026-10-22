import { create } from "zustand";

export type MusicCommand = "prev" | "toggle" | "next";

interface IslandMusic {
  isActive: boolean;
  isPlaying: boolean;
  label: string;
}

interface IslandExtrasState {
  water: { message: string } | null;
  music: IslandMusic;
  onWater: (choice: "drank" | "snooze" | "mute") => void;
  onMusic: (command: MusicCommand) => void;
}

// What Ocio (not ported yet) shows in the island: the water reminder and the music player's controls. Ocio sets
// these (and its handlers); until then they stay off and the island never shows them.
export const useIslandExtrasStore = create<IslandExtrasState>(() => ({
  water: null,
  music: { isActive: false, isPlaying: false, label: "" },
  onWater: () => {},
  onMusic: () => {},
}));
