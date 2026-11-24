import { create } from "zustand";
import { readStoredJson } from "@/utils/read-stored-json";
import { savePref } from "@/utils/save-pref";

interface Appearance {
  grouping: "on" | "off";
  compact: string;
  unreadMode: "sessions" | "dot" | "off";
}

export interface CategoryStyle {
  color?: string;
  onTop?: boolean;
}

export type CategoryDialog = { mode: "new"; workspaceId?: string } | { mode: "edit"; name: string };

interface SidebarPrefsState {
  appearance: Appearance;
  collapsedGroups: string[];
  groupOrder: string[];
  /** Your own categories: they show even with nothing in them (the workspaces keep theirs in `group`). */
  customCategories: string[];
  /** Color and «fijar arriba» of each of your categories. */
  categoryStyles: Record<string, CategoryStyle>;
  categoryDialog: CategoryDialog | null;
  seenSessions: Record<string, number>;
  sessionsCollapsed: boolean;
  toggleGroup: (group: string) => void;
  toggleSessions: () => void;
  setGroupOrder: (groupOrder: string[]) => void;
  openCategoryDialog: (dialog: CategoryDialog) => void;
  closeCategoryDialog: () => void;
  addCategory: (name: string) => void;
  saveCategory: (previous: string | null, name: string, style: CategoryStyle) => void;
  setCategoryStyle: (name: string, style: CategoryStyle) => void;
  removeCategory: (name: string) => void;
  noteSessionsBaseline: (sessions: { sessionId: string; lastModified: number }[]) => void;
  markSessionSeen: (session: { sessionId: string; lastModified?: number }) => void;
}

const APPEARANCE_DEFAULTS: Appearance = { grouping: "on", compact: "off", unreadMode: "sessions" };

export const useSidebarPrefsStore = create<SidebarPrefsState>((set, get) => ({
  appearance: { ...APPEARANCE_DEFAULTS, ...readStoredJson<Partial<Appearance>>("lens-ws-appearance", {}) },
  collapsedGroups: readStoredJson<string[]>("lens-ws-collapsed-groups", []),
  groupOrder: readStoredJson<string[]>("lens-ws-group-order", []),
  customCategories: readStoredJson<string[]>("lens-ws-categories", []),
  categoryStyles: readStoredJson<Record<string, CategoryStyle>>("lens-ws-category-styles", {}),
  categoryDialog: null,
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
  openCategoryDialog: (categoryDialog) => set({ categoryDialog }),
  closeCategoryDialog: () => set({ categoryDialog: null }),
  addCategory: (name) => {
    const customCategories = [...new Set([...get().customCategories, name])];
    set({ customCategories });
    savePref("lens-ws-categories", customCategories);
  },
  // Creates or edits one: a new name replaces the old one everywhere it's remembered (list, order, folded, style).
  saveCategory: (previous, name, style) => {
    const swap = (names: string[]) => [...new Set(names.map((candidate) => (candidate === previous ? name : candidate)))];
    const { customCategories, groupOrder, collapsedGroups, categoryStyles } = get();
    const { [previous ?? name]: _old, ...otherStyles } = categoryStyles;
    const next = {
      customCategories: [...new Set([...swap(customCategories), name])],
      groupOrder: previous ? swap(groupOrder) : groupOrder,
      collapsedGroups: previous ? swap(collapsedGroups) : collapsedGroups,
      categoryStyles: { ...otherStyles, [name]: style },
    };
    set(next);
    savePref("lens-ws-categories", next.customCategories);
    savePref("lens-ws-group-order", next.groupOrder);
    savePref("lens-ws-collapsed-groups", next.collapsedGroups);
    savePref("lens-ws-category-styles", next.categoryStyles);
  },
  // The fixed ones (Fijados, En curso…) only keep a style: they aren't added to your own list.
  setCategoryStyle: (name, style) => {
    const categoryStyles = { ...get().categoryStyles, [name]: style };
    set({ categoryStyles });
    savePref("lens-ws-category-styles", categoryStyles);
  },
  removeCategory: (name) => {
    const customCategories = get().customCategories.filter((candidate) => candidate !== name);
    const { [name]: _removed, ...categoryStyles } = get().categoryStyles;
    set({ customCategories, categoryStyles });
    savePref("lens-ws-categories", customCategories);
    savePref("lens-ws-category-styles", categoryStyles);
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
