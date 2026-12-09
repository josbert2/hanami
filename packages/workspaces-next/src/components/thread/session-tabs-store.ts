import { create } from "zustand";
import { currentProfileId, keyForProfile, readRaw, writeRaw } from "@/live/profile-scope";
import { MAX_SESSION_TABS } from "./thread-constants";
import type { SessionTab } from "./thread-types";

const SESSION_TABS_KEY = "lens-ws-session-tabs";
const TAB_GROUPS_KEY = "lens-ws-tab-groups";

// Chrome's group colors (its dark theme): a group without a name shows only its color.
export const TAB_GROUP_COLORS = [
  { id: "grey", label: "Gris", value: "#dadce0" },
  { id: "blue", label: "Azul", value: "#8ab4f8" },
  { id: "red", label: "Rojo", value: "#f28b82" },
  { id: "yellow", label: "Amarillo", value: "#fdd663" },
  { id: "green", label: "Verde", value: "#81c995" },
  { id: "pink", label: "Rosa", value: "#ff8bcb" },
  { id: "purple", label: "Morado", value: "#c58af9" },
  { id: "cyan", label: "Celeste", value: "#78d9ec" },
  { id: "orange", label: "Naranja", value: "#fcad70" },
] as const;

export const groupColorValue = (colorId: string) => (TAB_GROUP_COLORS.find((color) => color.id === colorId) ?? TAB_GROUP_COLORS[0]).value;

// A group of tabs, like Chrome's: a name, a color, and whether its chip shows the workspace's icon instead of the name.
/** An Iconsax icon for a group's chip: its name and paths (drawn in the group's color). */
export interface TabGroupIcon {
  name: string;
  paths: string[];
}

export interface TabGroup {
  id: string;
  name: string;
  color: string;
  useFavicon: boolean;
  isCollapsed: boolean;
  icon?: TabGroupIcon;
}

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
  groups: TabGroup[];
  lastActiveSessionId: string | null;
  closed: ClosedTab[];
  erroredSessionIds: string[];
  notice: SessionTabsNotice | null;
  rememberTab: (tab: SessionTab, evictRank?: EvictRank) => SessionTab | null;
  closeTab: (sessionId: string) => SessionTab | null;
  closeTabs: (sessionIds: string[]) => void;
  reopenLast: () => SessionTab | null;
  moveTab: (sessionId: string, delta: number) => void;
  setOrder: (sessionIds: string[], moved?: { sessionId: string; groupId: string | undefined }) => void;
  keepProfileTabs: (ownerOf: (tab: SessionTab) => string | null) => void;
  markErrored: (sessionId: string) => void;
  showNotice: (text: string, canUndo?: boolean) => void;
  hideNotice: () => void;
  groupTab: (sessionId: string, groupId?: string) => string | null;
  ensureBotGroups: (entries: { sessionId: string; group: Omit<TabGroup, "isCollapsed"> }[]) => void;
  pruneBotTabs: (workspaceIds: Set<string>, groupIds: Set<string>) => void;
  leaveGroup: (sessionId: string) => void;
  updateGroup: (groupId: string, patch: Partial<Omit<TabGroup, "id">>) => void;
  setTabColor: (sessionId: string, color: string | undefined) => void;
  // The server named the session (a continuation's «Wasin Lite 2»): the tab follows, open or not.
  renameTab: (sessionId: string, title: string) => void;
  // «Seguir en sesión nueva»: the same tab (place, group, color, name) now shows the continuation.
  swapTabSession: (sessionId: string, nextSessionId: string) => void;
  ungroup: (groupId: string) => void;
  // The next tab that opens joins this group («Nueva pestaña en el grupo»).
  joinNextTo: (groupId: string | null) => void;
}

// El último chat abierto de cada workspace, para volver a él al recargar (utils/session-to-open.ts).
export const LAST_SESSIONS_KEY = "lens-ws-last-sessions";
const rememberLastSession = (workspaceId: string, sessionId: string) => {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(LAST_SESSIONS_KEY) ?? "{}");
    const map = saved && typeof saved === "object" ? (saved as Record<string, string>) : {};
    if (map[workspaceId] !== sessionId) localStorage.setItem(LAST_SESSIONS_KEY, JSON.stringify({ ...map, [workspaceId]: sessionId }));
  } catch {}
};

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

const isTabGroup = (value: unknown): value is TabGroup => typeof value === "object" && value !== null && "id" in value && "color" in value && typeof value.id === "string";
const readGroups = (): TabGroup[] => {
  try {
    const saved: unknown = JSON.parse(readRaw(keyForProfile(TAB_GROUPS_KEY, currentProfileId())) ?? "[]");
    return Array.isArray(saved) ? saved.filter(isTabGroup) : [];
  } catch {
    return [];
  }
};
const saveGroups = (groups: TabGroup[]) => {
  try {
    localStorage.setItem(TAB_GROUPS_KEY, JSON.stringify(groups));
  } catch {}
};

// A group's tabs stay together: a tab dropped between two tabs of a group joins it, and a grouped tab left apart from
// the rest of its group (dragged out) leaves it. Groups with no tabs left are dropped.
const tidyGroups = (tabs: SessionTab[], groups: TabGroup[]) => {
  const seen = new Set<string>();
  let previous: string | undefined;
  const next = tabs.map((tab, index) => {
    let groupId = tab.groupId && groups.some((group) => group.id === tab.groupId) ? tab.groupId : undefined;
    const after = tabs[index + 1]?.groupId;
    if (!groupId && previous && previous === after) groupId = previous;
    if (groupId && seen.has(groupId) && previous !== groupId) groupId = undefined;
    if (groupId) seen.add(groupId);
    previous = groupId;
    return groupId === tab.groupId ? tab : { ...tab, groupId };
  });
  return { tabs: next, groups: groups.filter((group) => seen.has(group.id)) };
};

// Saves both and returns them for set(); `tabs` keep their identity when nothing changed.
const commit = (tabs: SessionTab[], groups: TabGroup[]) => {
  const tidy = tidyGroups(tabs, groups);
  saveTabs(tidy.tabs);
  saveGroups(tidy.groups);
  return tidy;
};

const nextGroupColor = (groups: TabGroup[]) => TAB_GROUP_COLORS.find((color) => color.id !== "grey" && !groups.some((group) => group.color === color.id))?.id ?? "blue";
let joiningGroupId: string | null = null;
/** The group a tab opened now would join (from «Nueva pestaña en el grupo», or else the open tab's group). */
export const joiningGroupOf = (tabs: SessionTab[], lastActiveSessionId: string | null) => joiningGroupId ?? tabs.find((candidate) => candidate.sessionId === lastActiveSessionId)?.groupId;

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
  groups: readGroups(),
  lastActiveSessionId: null,
  closed: [],
  erroredSessionIds: [],
  notice: null,
  // The open session becomes a tab (next to the one you came from); seeing it clears its error mark. Returns the tab
  // that had to go to stay under the cap, if any.
  rememberTab: (tab, evictRank) => {
    rememberLastSession(tab.workspaceId, tab.sessionId);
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
    // Opened from a grouped tab (or from «Nueva pestaña en el grupo»), it lands at the end of that group, like Chrome.
    const groupId = joiningGroupOf(tabs, lastActiveSessionId);
    joiningGroupId = null;
    const lastOfGroup = groupId ? tabs.findLastIndex((candidate) => candidate.groupId === groupId) : -1;
    const fromIndex = lastOfGroup >= 0 ? lastOfGroup : tabs.findIndex((candidate) => candidate.sessionId === lastActiveSessionId);
    const inserted = [...tabs];
    inserted.splice(fromIndex < 0 ? inserted.length : fromIndex + 1, 0, lastOfGroup >= 0 ? { ...tab, groupId } : tab);
    const { next, evicted } = trimToCap(inserted, new Set([tab.sessionId, lastActiveSessionId ?? ""]), evictRank);
    set({ ...commit(next, get().groups), lastActiveSessionId: tab.sessionId, ...errored });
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
    set({ ...commit(next, get().groups), closed: [...closed, { tab: closing, index }].slice(-MAX_SESSION_TABS) });
    return next[index] ?? next[index - 1] ?? null;
  },
  // Several at once (Cerrar otras / a la derecha): each goes to the closed list, so the undo brings them back one by one.
  closeTabs: (sessionIds) => {
    const { tabs, closed } = get();
    const closing = tabs.flatMap((tab, index) => (sessionIds.includes(tab.sessionId) ? [{ tab, index }] : []));
    if (!closing.length) return;
    const next = tabs.filter((tab) => !sessionIds.includes(tab.sessionId));
    set(commit(next, get().groups));
    // Right to left, so undoing puts back the leftmost first and each one lands in its old place.
    set({ closed: [...closed, ...closing.reverse()].slice(-MAX_SESSION_TABS) });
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
    set({ ...commit(next, get().groups), closed: rest });
    return last.tab;
  },
  moveTab: (sessionId, delta) => {
    const { tabs } = get();
    const from = tabs.findIndex((tab) => tab.sessionId === sessionId);
    const to = Math.max(0, Math.min(tabs.length - 1, from + delta));
    if (from < 0 || from === to) return;
    const next = [...tabs];
    next.splice(to, 0, ...next.splice(from, 1));
    set(commit(next, get().groups));
  },
  // A drag drops a new order of the shown tabs; tabs not in it (a workspace that is gone) keep their place at the end.
  // The dragged tab may also have joined or left a group (dropped over its chip or among its tabs, or outside).
  setOrder: (sessionIds, moved) => {
    const { tabs } = get();
    const ordered = sessionIds
      .map((sessionId) => tabs.find((tab) => tab.sessionId === sessionId))
      .filter((tab): tab is SessionTab => Boolean(tab))
      .map((tab) => (moved && tab.sessionId === moved.sessionId && tab.groupId !== moved.groupId ? { ...tab, groupId: moved.groupId } : tab));
    const next = [...ordered, ...tabs.filter((tab) => !sessionIds.includes(tab.sessionId))];
    if (next.every((tab, index) => tab === tabs[index])) return;
    set(commit(next, get().groups));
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
    set({ ...commit(next, get().groups), closed: closed.filter((entry) => !foreign.includes(entry.tab)) });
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
  // Into an existing group (it moves to that group's end) or into a new one that starts where the tab is. Returns the
  // group's id, so the new one can open its editor.
  groupTab: (sessionId, groupId) => {
    const { tabs, groups } = get();
    const tab = tabs.find((candidate) => candidate.sessionId === sessionId);
    if (!tab) return null;
    if (!groupId) {
      const group: TabGroup = { id: crypto.randomUUID(), name: "", color: nextGroupColor(groups), useFavicon: false, isCollapsed: false };
      const next = tabs.map((candidate) => (candidate === tab ? { ...candidate, groupId: group.id } : candidate));
      // Not tidied first: a lone tab between two of another group would join that one instead.
      const kept = { tabs: next, groups: [...groups, group] };
      saveTabs(kept.tabs);
      saveGroups(kept.groups);
      set(kept);
      return group.id;
    }
    const rest = tabs.filter((candidate) => candidate !== tab);
    const at = rest.findLastIndex((candidate) => candidate.groupId === groupId);
    rest.splice(at < 0 ? rest.length : at + 1, 0, { ...tab, groupId });
    set(commit(rest, groups.map((group) => (group.id === groupId ? { ...group, isCollapsed: false } : group))));
    return groupId;
  },
  // Cada bot es un grupo de pestañas con sus chats (id «bot:<id>», su nombre, su color y su mascota en el chip): crea
  // el grupo si falta, le pone nombre y color al día y mete en él las pestañas de ese bot que estén sueltas.
  ensureBotGroups: (entries) => {
    const { tabs, groups } = get();
    let nextGroups = groups;
    let nextTabs = tabs;
    let isChanged = false;
    for (const { sessionId, group } of entries) {
      const existing = nextGroups.find((candidate) => candidate.id === group.id);
      if (!existing) {
        nextGroups = [...nextGroups, { ...group, isCollapsed: false }];
        isChanged = true;
      } else if (existing.name !== group.name || existing.color !== group.color || !existing.useFavicon) {
        nextGroups = nextGroups.map((candidate) => (candidate.id === group.id ? { ...candidate, name: group.name, color: group.color, useFavicon: true } : candidate));
        isChanged = true;
      }
      const tab = nextTabs.find((candidate) => candidate.sessionId === sessionId);
      if (!tab || tab.groupId === group.id) continue;
      const rest = nextTabs.filter((candidate) => candidate !== tab);
      const at = rest.findLastIndex((candidate) => candidate.groupId === group.id);
      rest.splice(at < 0 ? rest.length : at + 1, 0, { ...tab, groupId: group.id });
      nextTabs = rest;
      isChanged = true;
    }
    if (isChanged) set(commit(nextTabs, nextGroups));
  },
  // Un bot o una sala que se borró se lleva sus pestañas y su grupo: si no, el grupo viejo seguía en la barra.
  pruneBotTabs: (workspaceIds, groupIds) => {
    const { tabs, groups } = get();
    const nextTabs = tabs.filter((tab) => !workspaceIds.has(tab.workspaceId) && !(tab.groupId && groupIds.has(tab.groupId)));
    const nextGroups = groups.filter((group) => !groupIds.has(group.id));
    if (nextTabs.length !== tabs.length || nextGroups.length !== groups.length) set(commit(nextTabs, nextGroups));
  },
  // Out of its group: it goes right after the group, so the group stays together.
  leaveGroup: (sessionId) => {
    const { tabs, groups } = get();
    const tab = tabs.find((candidate) => candidate.sessionId === sessionId);
    if (!tab?.groupId) return;
    const rest = tabs.filter((candidate) => candidate !== tab);
    const at = rest.findLastIndex((candidate) => candidate.groupId === tab.groupId);
    rest.splice(at < 0 ? tabs.indexOf(tab) : at + 1, 0, { ...tab, groupId: undefined });
    set(commit(rest, groups));
  },
  setTabColor: (sessionId, color) => {
    const { tabs, groups } = get();
    set(commit(tabs.map((tab) => (tab.sessionId === sessionId ? { ...tab, color } : tab)), groups));
  },
  updateGroup: (groupId, patch) => {
    const groups = get().groups.map((group) => (group.id === groupId ? { ...group, ...patch } : group));
    saveGroups(groups);
    set({ groups });
  },
  ungroup: (groupId) => {
    const { tabs, groups } = get();
    set(commit(tabs.map((tab) => (tab.groupId === groupId ? { ...tab, groupId: undefined } : tab)), groups.filter((group) => group.id !== groupId)));
  },
  renameTab: (sessionId, title) => {
    const { tabs } = get();
    if (!tabs.some((tab) => tab.sessionId === sessionId && tab.title !== title)) return;
    const renamed = tabs.map((tab) => (tab.sessionId === sessionId ? { ...tab, title } : tab));
    saveTabs(renamed);
    set({ tabs: renamed });
  },
  swapTabSession: (sessionId, nextSessionId) => {
    const { tabs, lastActiveSessionId } = get();
    if (!tabs.some((tab) => tab.sessionId === sessionId)) return;
    const swapped = tabs.filter((tab) => tab.sessionId !== nextSessionId).map((tab) => (tab.sessionId === sessionId ? { ...tab, sessionId: nextSessionId } : tab));
    saveTabs(swapped);
    set({ tabs: swapped, lastActiveSessionId: lastActiveSessionId === sessionId ? nextSessionId : lastActiveSessionId });
  },
  joinNextTo: (groupId) => {
    joiningGroupId = groupId;
  },
}));

// Pestañas de sesión nueva sin mensaje todavía, como la «Nueva pestaña» de Chrome: se quedan en la barra al cambiar a
// otra, hasta que la cierras o mandas el primer mensaje. Una por workspace; solo en esta ventana.
export interface DraftTab {
  workspaceId: string;
  after: string | null;
}
interface DraftTabsState {
  drafts: DraftTab[];
  addDraft: (workspaceId: string, after: string | null) => void;
  removeDraft: (workspaceId: string) => void;
}
export const useDraftTabsStore = create<DraftTabsState>((set, get) => ({
  drafts: [],
  addDraft: (workspaceId, after) => {
    if (get().drafts.some((draft) => draft.workspaceId === workspaceId)) return;
    set({ drafts: [...get().drafts, { workspaceId, after }] });
  },
  removeDraft: (workspaceId) => {
    if (!get().drafts.some((draft) => draft.workspaceId === workspaceId)) return;
    set({ drafts: get().drafts.filter((draft) => draft.workspaceId !== workspaceId) });
  },
}));
