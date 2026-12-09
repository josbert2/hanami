import { create } from "zustand";
import { readStoredJson } from "@/utils/read-stored-json";
import { savePref } from "@/utils/save-pref";

// Groups of the «Chats» view (variante 1 of manual-20261209-1130) live on the server, in each workspace's `chatGroup`
// (an agent can make them: POST /api/workspaces with parentId). Here only what is this browser's: which folders are
// folded, and the chats taken out of their group on their own.
const COLLAPSED_KEY = "lens-ws-chat-groups-collapsed";
const LOOSE_KEY = "lens-ws-chat-loose";

interface ChatGroupsState {
  collapsed: string[];
  // Chats taken out of their workspace's group on their own («Sacar solo este chat»); the rest of it stays inside.
  looseSessionIds: string[];
  toggle: (name: string) => void;
  renameCollapsed: (previous: string, name: string) => void;
  setLoose: (sessionIds: string[], isLoose: boolean) => void;
}

export const useChatGroupsStore = create<ChatGroupsState>((set, get) => ({
  collapsed: readStoredJson<string[]>(COLLAPSED_KEY, []),
  looseSessionIds: readStoredJson<string[]>(LOOSE_KEY, []),
  toggle: (name) => {
    const current = get().collapsed;
    const collapsed = current.includes(name) ? current.filter((candidate) => candidate !== name) : [...current, name];
    set({ collapsed });
    savePref(COLLAPSED_KEY, collapsed);
  },
  renameCollapsed: (previous, name) => {
    const collapsed = get().collapsed.map((candidate) => (candidate === previous ? name : candidate));
    set({ collapsed });
    savePref(COLLAPSED_KEY, collapsed);
  },
  setLoose: (sessionIds, isLoose) => {
    const rest = get().looseSessionIds.filter((id) => !sessionIds.includes(id));
    const looseSessionIds = isLoose ? [...rest, ...sessionIds] : rest;
    set({ looseSessionIds });
    savePref(LOOSE_KEY, looseSessionIds);
  },
}));
