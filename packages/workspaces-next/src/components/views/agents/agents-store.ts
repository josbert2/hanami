import { create } from "zustand";
import { savePref } from "@/utils/save-pref";
import { readStoredText } from "@/utils/read-stored-text";
import {
  AGENT_DOC_COLLAPSED_KEY,
  AGENT_DOC_SELECTED_KEY,
  AGENTS_MODE_KEY,
} from "./agents-constants";
import type { AgentsMode, AgentsTab, DocSide, MentorDryRun } from "./agents-types";
import { readStoredList } from "./utils/read-stored-list";

interface AgentsState {
  tab: AgentsTab;
  mode: AgentsMode;
  editingId: string | null;
  selectedId: string | null;
  side: DocSide;
  query: string;
  collapsed: string[];
  editingFactId: string | null;
  isAddingFact: boolean;
  isAddingSkill: boolean;
  isWatchEditing: boolean;
  isRejectedOpen: boolean;
  dryRun: MentorDryRun | null;
  saveState: string;
  openDiffs: string[];
  setTab: (tab: AgentsTab) => void;
  setMode: (mode: AgentsMode) => void;
  openEditor: (agentId: string) => void;
  closeEditor: () => void;
  select: (agentId: string) => void;
  setSide: (side: DocSide) => void;
  setQuery: (query: string) => void;
  toggleGroup: (category: string) => void;
  toggleDiff: (versionId: string) => void;
}

const readMode = (): AgentsMode => (readStoredText(AGENTS_MODE_KEY) === "cards" ? "cards" : "doc");

export const useAgentsStore = create<AgentsState>((set) => ({
  tab: "all",
  mode: readMode(),
  editingId: null,
  selectedId: readStoredText(AGENT_DOC_SELECTED_KEY),
  side: "suggestions",
  query: "",
  collapsed: readStoredList(AGENT_DOC_COLLAPSED_KEY),
  editingFactId: null,
  isAddingFact: false,
  isAddingSkill: false,
  isWatchEditing: false,
  isRejectedOpen: false,
  dryRun: null,
  saveState: "",
  openDiffs: [],
  setTab: (tab) => set({ tab }),
  setMode: (mode) => {
    savePref(AGENTS_MODE_KEY, mode);
    set({ mode });
  },
  openEditor: (agentId) => set({ editingId: agentId }),
  closeEditor: () => set({ editingId: null }),
  select: (agentId) => {
    savePref(AGENT_DOC_SELECTED_KEY, agentId);
    set({
      selectedId: agentId,
      editingFactId: null,
      isAddingFact: false,
      isAddingSkill: false,
      saveState: "",
    });
  },
  setSide: (side) => set({ side }),
  setQuery: (query) => set({ query }),
  toggleGroup: (category) =>
    set((current) => {
      const collapsed = current.collapsed.includes(category)
        ? current.collapsed.filter((name) => name !== category)
        : [...current.collapsed, category];
      savePref(AGENT_DOC_COLLAPSED_KEY, collapsed);
      return { collapsed };
    }),
  toggleDiff: (versionId) =>
    set((current) => ({
      openDiffs: current.openDiffs.includes(versionId)
        ? current.openDiffs.filter((id) => id !== versionId)
        : [...current.openDiffs, versionId],
    })),
}));

export const agentsActions = () => useAgentsStore.getState();
