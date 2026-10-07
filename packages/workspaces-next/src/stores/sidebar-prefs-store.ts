import { create } from "zustand";
import { readStoredJson } from "@/utils/read-stored-json";
import { savePref } from "@/utils/save-pref";

interface Appearance {
  grouping: "on" | "off";
  compact: string;
  unreadMode: "sessions" | "dot" | "off";
}

interface SidebarPrefsState {
  appearance: Appearance;
  collapsedGroups: string[];
  groupOrder: string[];
  seenSessions: Record<string, number>;
  sessionsCollapsed: boolean;
  toggleGroup: (group: string) => void;
  toggleSessions: () => void;
  setGroupOrder: (groupOrder: string[]) => void;
  noteSessionsBaseline: (sessions: { sessionId: string; lastModified: number }[]) => void;
  markSessionSeen: (session: { sessionId: string; lastModified?: number }) => void;
}

const APPEARANCE_DEFAULTS: Appearance = { grouping: "on", compact: "off", unreadMode: "sessions" };

export const useSidebarPrefsStore = create<SidebarPrefsState>((set, get) => ({
  appearance: { ...APPEARANCE_DEFAULTS, ...readStoredJson<Partial<Appearance>>("lens-ws-appearance", {}) },
  collapsedGroups: readStoredJson<string[]>("lens-ws-collapsed-groups", []),
  groupOrder: readStoredJson<string[]>("lens-ws-group-order", []),
  seenSessions: readStoredJson<Record<string, number>>("lens-ws-seen-sessions", {}),
  sessionsCollapsed: readStoredJson<boolean>("lens-ws-sessions-collapsed", false),
  toggleGroup: (group) => {
    const collapsed = get().collapsedGroups;
    const collapsedGroups = collapsed.includes(group) ? collapsed.filter((candidate) => candidate !== group) : [...collapsed, group];
    set({ collapsedGroups });
    savePref("lens-ws-collapsed-groups", collapsedGroups);
  },
  toggleSessions: () => {
    const sessionsCollapsed = !get().sessionsCollapsed;
    set({ sessionsCollapsed });
    savePref("lens-ws-sessions-collapsed", String(sessionsCollapsed));
  },
  setGroupOrder: (groupOrder) => {
    set({ groupOrder });
    savePref("lens-ws-group-order", groupOrder);
  },
  // Sessions seen for the first time start as read, so only what changes from now on is marked new.
  noteSessionsBaseline: (sessions) => {
    const seen = get().seenSessions;
    const unseen = sessions.filter((session) => seen[session.sessionId] === undefined);
    if (!unseen.length) return;
    const seenSessions = { ...seen, ...Object.fromEntries(unseen.map((session) => [session.sessionId, session.lastModified ?? Date.now()])) };
    set({ seenSessions });
    savePref("lens-ws-seen-sessions", seenSessions);
  },
  // Opening a session (or having it open while it changes) marks it read up to now.
  markSessionSeen: (session) => {
    const seenSessions = { ...get().seenSessions, [session.sessionId]: Math.max(Date.now(), session.lastModified ?? 0) };
    set({ seenSessions });
    savePref("lens-ws-seen-sessions", seenSessions);
  },
}));
