import { create } from "zustand";
import { readStoredJson } from "@/utils/read-stored-json";
import { MAX_SESSION_TABS } from "./thread-constants";
import type { SessionTab } from "./thread-types";

const SESSION_TABS_KEY = "lens-ws-session-tabs";

interface SessionTabsState {
  tabs: SessionTab[];
  lastActiveSessionId: string | null;
  rememberTab: (tab: SessionTab) => void;
  closeTab: (sessionId: string) => SessionTab | null;
}

const isSessionTab = (value: unknown): value is SessionTab =>
  typeof value === "object" && value !== null && "workspaceId" in value && "sessionId" in value && Boolean(value.workspaceId) && Boolean(value.sessionId);

const readTabs = () => {
  const saved = readStoredJson<unknown>(SESSION_TABS_KEY, []);
  return Array.isArray(saved) ? saved.filter(isSessionTab) : [];
};

// Same as the legacy: the tabs live only in this browser (not in prefs.json).
const saveTabs = (tabs: SessionTab[]) => {
  try {
    localStorage.setItem(SESSION_TABS_KEY, JSON.stringify(tabs));
  } catch {}
};

export const useSessionTabsStore = create<SessionTabsState>((set, get) => ({
  tabs: readTabs(),
  lastActiveSessionId: null,
  // The open session becomes a tab (next to the one you came from); the oldest inactive tab goes when there are too many.
  rememberTab: (tab) => {
    const { tabs, lastActiveSessionId } = get();
    const existing = tabs.find((candidate) => candidate.sessionId === tab.sessionId);
    if (existing) {
      if (existing.title !== tab.title) {
        const renamed = tabs.map((candidate) => (candidate === existing ? { ...candidate, title: tab.title } : candidate));
        saveTabs(renamed);
        set({ tabs: renamed, lastActiveSessionId: tab.sessionId });
      } else if (lastActiveSessionId !== tab.sessionId) set({ lastActiveSessionId: tab.sessionId });
      return;
    }
    const fromIndex = tabs.findIndex((candidate) => candidate.sessionId === lastActiveSessionId);
    const next = [...tabs];
    next.splice(fromIndex < 0 ? next.length : fromIndex + 1, 0, tab);
    while (next.length > MAX_SESSION_TABS) next.splice(next.findIndex((candidate) => candidate.sessionId !== tab.sessionId), 1);
    saveTabs(next);
    set({ tabs: next, lastActiveSessionId: tab.sessionId });
  },
  closeTab: (sessionId) => {
    const { tabs } = get();
    const index = tabs.findIndex((tab) => tab.sessionId === sessionId);
    if (index < 0) return null;
    const next = tabs.filter((tab) => tab.sessionId !== sessionId);
    saveTabs(next);
    set({ tabs: next });
    return next[index] ?? next[index - 1] ?? null;
  },
}));
