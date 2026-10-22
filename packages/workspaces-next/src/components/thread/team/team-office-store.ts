import { create } from "zustand";

interface TeamOfficeStore {
  isOpen: boolean;
  /** The agent whose chat opens with the office (a notice's «Ver»), or null for «Equipo». */
  focusAgent: number | null;
  /** The slot whose «Personalizar» opens in its chat (from a desk on the map). */
  customizing: number | null;
  /** Your presence in the office: shown on your tag and the bottom bar. */
  presence: "available" | "focus" | "away";
  open: (agent?: number | null) => void;
  close: () => void;
  customize: (agent: number | null) => void;
  setPresence: (presence: "available" | "focus" | "away") => void;
}

// Open across sessions and workspaces: switching tabs or workspaces keeps you in the office, now of that workspace.
export const useTeamOfficeStore = create<TeamOfficeStore>((set) => ({
  isOpen: false,
  focusAgent: null,
  customizing: null,
  presence: "available",
  open: (agent = null) => set({ isOpen: true, focusAgent: agent }),
  close: () => set({ isOpen: false, focusAgent: null, customizing: null }),
  customize: (agent) => set({ customizing: agent }),
  setPresence: (presence) => set({ presence }),
}));
