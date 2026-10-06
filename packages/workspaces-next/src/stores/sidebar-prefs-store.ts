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
  toggleGroup: (group: string) => void;
}

const APPEARANCE_DEFAULTS: Appearance = { grouping: "on", compact: "off", unreadMode: "sessions" };

export const useSidebarPrefsStore = create<SidebarPrefsState>((set, get) => ({
  appearance: { ...APPEARANCE_DEFAULTS, ...readStoredJson<Partial<Appearance>>("lens-ws-appearance", {}) },
  collapsedGroups: readStoredJson<string[]>("lens-ws-collapsed-groups", []),
  groupOrder: readStoredJson<string[]>("lens-ws-group-order", []),
  seenSessions: readStoredJson<Record<string, number>>("lens-ws-seen-sessions", {}),
  toggleGroup: (group) => {
    const collapsed = get().collapsedGroups;
    const collapsedGroups = collapsed.includes(group) ? collapsed.filter((candidate) => candidate !== group) : [...collapsed, group];
    set({ collapsedGroups });
    savePref("lens-ws-collapsed-groups", collapsedGroups);
  },
}));
