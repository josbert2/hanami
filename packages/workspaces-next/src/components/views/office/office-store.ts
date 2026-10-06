import { create } from "zustand";
import { readStoredText } from "@/utils/read-stored-text";
import { FEED_LIMIT, OFFICE_MODE_KEY, SALAS_THEME_KEY } from "./office-constants";
import type { DecorInfo, FeedEntry, OfficeMode, OfficeStatus } from "./office-types";
import { DEFAULT_SALAS_THEME, SALAS_THEMES } from "./rooms/salas-themes";
import { writeStored } from "@/components/side-panel/utils/write-stored";

interface OfficeState {
  mode: OfficeMode;
  salasTheme: string;
  feed: FeedEntry[];
  lastStatus: Record<string, OfficeStatus>;
  decor: DecorInfo;
  setMode: (mode: OfficeMode) => void;
  setSalasTheme: (themeId: string) => void;
  pushFeed: (entry: Omit<FeedEntry, "id" | "at">) => void;
  rememberStatuses: (statuses: Record<string, OfficeStatus>) => void;
  setDecor: (decor: DecorInfo) => void;
}

const storedTheme = readStoredText(SALAS_THEME_KEY);
let nextFeedId = 0;

// Oficina's own state, kept for the app's life like the legacy: the view mode and Salas style (remembered), what
// happened lately (the feed) and each workspace's last status, so a change is noticed even after leaving the view.
export const useOfficeStore = create<OfficeState>((set) => ({
  mode: readStoredText(OFFICE_MODE_KEY) === "salas" ? "salas" : "mapa",
  salasTheme: storedTheme && SALAS_THEMES[storedTheme] ? storedTheme : DEFAULT_SALAS_THEME,
  feed: [],
  lastStatus: {},
  decor: { picked: null, count: 0, hasSelection: false },
  setMode: (mode) => {
    writeStored(OFFICE_MODE_KEY, mode);
    set({ mode });
  },
  setSalasTheme: (salasTheme) => {
    writeStored(SALAS_THEME_KEY, salasTheme);
    set({ salasTheme });
  },
  pushFeed: (entry) => {
    nextFeedId += 1;
    set((current) => ({
      feed: [{ ...entry, id: nextFeedId, at: Date.now() }, ...current.feed].slice(0, FEED_LIMIT),
    }));
  },
  rememberStatuses: (statuses) =>
    set((current) => ({ lastStatus: { ...current.lastStatus, ...statuses } })),
  setDecor: (decor) => set({ decor }),
}));
