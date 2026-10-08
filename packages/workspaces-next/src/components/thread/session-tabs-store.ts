import { create } from "zustand";
import { currentProfileId, keyForProfile, readRaw, writeRaw } from "@/live/profile-scope";
import { MAX_SESSION_TABS } from "./thread-constants";
import type { SessionTab } from "./thread-types";

const SESSION_TABS_KEY = "lens-ws-session-tabs";

// How willing a tab is to go when there are too many: lower goes first; null never goes (working or waiting on you).
export type EvictRank = (tab: SessionTab) => number | null;

interface ClosedTab {
  tab: SessionTab;
  index: number;
}

export interface SessionTabsNotice {
  key: number;
  text: string;
  canUndo: boolean;
}

interface SessionTabsState {
  tabs: SessionTab[];
  lastActiveSessionId: string | null;
  closed: ClosedTab[];
  erroredSessionIds: string[];
  notice: SessionTabsNotice | null;
  rememberTab: (tab: SessionTab, evictRank?: EvictRank) => SessionTab | null;
  closeTab: (sessionId: string) => SessionTab | null;
  closeTabs: (sessionIds: string[]) => void;
  reopenLast: () => SessionTab | null;
  moveTab: (sessionId: string, delta: number) => void;
  setOrder: (sessionIds: string[]) => void;
  keepProfileTabs: (ownerOf: (tab: SessionTab) => string | null) => void;
  markErrored: (sessionId: string) => void;
  showNotice: (text: string, canUndo?: boolean) => void;
  hideNotice: () => void;
}

const isSessionTab = (value: unknown): value is SessionTab =>
  typeof value === "object" && value !== null && "workspaceId" in value && "sessionId" in value && Boolean(value.workspaceId) && Boolean(value.sessionId);

const parseTabs = (text: string | null) => {
  try {
    const saved: unknown = text === null ? [] : JSON.parse(text);
    return Array.isArray(saved) ? saved.filter(isSessionTab) : [];
  } catch {
    return [];
  }
};

// Each profile keeps its own tabs (its own key, see live/profile-scope.ts). Read as stored: a profile without tabs yet
// starts empty instead of inheriting Principal's, like other scoped keys do.
const readTabs = () => parseTabs(readRaw(keyForProfile(SESSION_TABS_KEY, currentProfileId())));

// Same as the legacy: the tabs live only in this browser (not in prefs.json).
const saveTabs = (tabs: SessionTab[]) => {
  try {
    localStorage.setItem(SESSION_TABS_KEY, JSON.stringify(tabs));
  } catch {}
};

// Over the cap, the oldest calm tab goes; a tab that is working or waiting on you never does, even if that means
// keeping one more than the cap for a while.
const trimToCap = (tabs: SessionTab[], keep: Set<string>, evictRank?: EvictRank) => {
  const next = [...tabs];
  const evicted: SessionTab[] = [];
  while (next.length > MAX_SESSION_TABS) {
    let victim = -1;
    let victimRank = Number.POSITIVE_INFINITY;
    next.forEach((tab, index) => {
      if (keep.has(tab.sessionId)) return;
      const rank = evictRank ? evictRank(tab) : 0;
      if (rank !== null && rank < victimRank) [victim, victimRank] = [index, rank];
    });
    if (victim < 0) break;
    evicted.push(...next.splice(victim, 1));
  }
  return { next, evicted };
};

let noticeKey = 0;

export const useSessionTabsStore = create<SessionTabsState>((set, get) => ({
  tabs: readTabs(),
  lastActiveSessionId: null,
  closed: [],
  erroredSessionIds: [],
  notice: null,
  // The open session becomes a tab (next to the one you came from); seeing it clears its error mark. Returns the tab
  // that had to go to stay under the cap, if any.
  rememberTab: (tab, evictRank) => {
    const { tabs, lastActiveSessionId, erroredSessionIds } = get();
    const errored = erroredSessionIds.includes(tab.sessionId) ? { erroredSessionIds: erroredSessionIds.filter((sessionId) => sessionId !== tab.sessionId) } : {};
    const existing = tabs.find((candidate) => candidate.sessionId === tab.sessionId);
    if (existing) {
      if (existing.title !== tab.title || existing.workspaceId !== tab.workspaceId) {
        const renamed = tabs.map((candidate) => (candidate === existing ? { ...candidate, title: tab.title, workspaceId: tab.workspaceId } : candidate));
        saveTabs(renamed);
        set({ tabs: renamed, lastActiveSessionId: tab.sessionId, ...errored });
      } else if (lastActiveSessionId !== tab.sessionId || "erroredSessionIds" in errored) set({ lastActiveSessionId: tab.sessionId, ...errored });
      return null;
    }
    const fromIndex = tabs.findIndex((candidate) => candidate.sessionId === lastActiveSessionId);
    const inserted = [...tabs];
    inserted.splice(fromIndex < 0 ? inserted.length : fromIndex + 1, 0, tab);
    const { next, evicted } = trimToCap(inserted, new Set([tab.sessionId, lastActiveSessionId ?? ""]), evictRank);
    saveTabs(next);
    set({ tabs: next, lastActiveSessionId: tab.sessionId, ...errored });
    return evicted[0] ?? null;
  },
  // Closing only takes the tab off the strip: the session keeps running and stays in its workspace. Returns the tab
  // that takes its place (the one to its right, or else to its left).
  closeTab: (sessionId) => {
    const { tabs, closed } = get();
    const index = tabs.findIndex((tab) => tab.sessionId === sessionId);
    const closing = tabs[index];
    if (!closing) return null;
    const next = tabs.filter((tab) => tab.sessionId !== sessionId);
    saveTabs(next);
    set({ tabs: next, closed: [...closed, { tab: closing, index }].slice(-MAX_SESSION_TABS) });
    return next[index] ?? next[index - 1] ?? null;
  },
  // Several at once (Cerrar otras / a la derecha): each goes to the closed list, so the undo brings them back one by one.
  closeTabs: (sessionIds) => {
    const { tabs, closed } = get();
    const closing = tabs.flatMap((tab, index) => (sessionIds.includes(tab.sessionId) ? [{ tab, index }] : []));
    if (!closing.length) return;
    const next = tabs.filter((tab) => !sessionIds.includes(tab.sessionId));
    saveTabs(next);
    // Right to left, so undoing puts back the leftmost first and each one lands in its old place.
    set({ tabs: next, closed: [...closed, ...closing.reverse()].slice(-MAX_SESSION_TABS) });
  },
  reopenLast: () => {
    const { tabs, closed } = get();
    const last = closed.at(-1);
    if (!last) return null;
    const rest = closed.slice(0, -1);
    if (tabs.some((tab) => tab.sessionId === last.tab.sessionId)) {
      set({ closed: rest });
      return last.tab;
    }
    const inserted = [...tabs];
    inserted.splice(Math.min(last.index, inserted.length), 0, last.tab);
    const { next } = trimToCap(inserted, new Set([last.tab.sessionId]));
    saveTabs(next);
    set({ tabs: next, closed: rest });
    return last.tab;
  },
  moveTab: (sessionId, delta) => {
    const { tabs } = get();
    const from = tabs.findIndex((tab) => tab.sessionId === sessionId);
    const to = Math.max(0, Math.min(tabs.length - 1, from + delta));
    if (from < 0 || from === to) return;
    const next = [...tabs];
    next.splice(to, 0, ...next.splice(from, 1));
    saveTabs(next);
    set({ tabs: next });
  },
  // A drag drops a new order of the shown tabs; tabs not in it (a workspace that is gone) keep their place at the end.
  setOrder: (sessionIds) => {
    const { tabs } = get();
    const ordered = sessionIds.map((sessionId) => tabs.find((tab) => tab.sessionId === sessionId)).filter((tab): tab is SessionTab => Boolean(tab));
    const next = [...ordered, ...tabs.filter((tab) => !sessionIds.includes(tab.sessionId))];
    if (next.every((tab, index) => tab === tabs[index])) return;
    saveTabs(next);
    set({ tabs: next });
  },
  // A tab whose workspace belongs to another profile goes to that profile's own list (at its end, if under the cap):
  // this sorts out lists saved before tabs were per profile, and follows a workspace moved to another profile.
  keepProfileTabs: (ownerOf) => {
    const here = currentProfileId();
    const { tabs, closed } = get();
    const foreign = tabs.filter((tab) => {
      const owner = ownerOf(tab);
      return owner !== null && owner !== here;
    });
    if (!foreign.length) return;
    const byOwner = new Map<string, SessionTab[]>();
    for (const tab of foreign) {
      const owner = ownerOf(tab) ?? "";
      byOwner.set(owner, [...(byOwner.get(owner) ?? []), tab]);
    }
    for (const [owner, moving] of byOwner) {
      const key = keyForProfile(SESSION_TABS_KEY, owner);
      const theirs = parseTabs(readRaw(key));
      const added = moving.filter((tab) => !theirs.some((candidate) => candidate.sessionId === tab.sessionId));
      writeRaw(key, JSON.stringify([...theirs, ...added].slice(0, Math.max(theirs.length, MAX_SESSION_TABS))));
    }
    const next = tabs.filter((tab) => !foreign.includes(tab));
    saveTabs(next);
    set({ tabs: next, closed: closed.filter((entry) => !foreign.includes(entry.tab)) });
  },
  markErrored: (sessionId) => {
    const { erroredSessionIds } = get();
    if (!erroredSessionIds.includes(sessionId)) set({ erroredSessionIds: [...erroredSessionIds, sessionId] });
  },
  showNotice: (text, canUndo = false) => {
    noticeKey += 1;
    set({ notice: { key: noticeKey, text, canUndo } });
  },
  hideNotice: () => set({ notice: null }),
}));
