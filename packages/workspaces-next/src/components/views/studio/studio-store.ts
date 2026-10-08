import { create } from "zustand";
import type { StudioPin, StudioViewing } from "./studio-types";

const NO_PINS: StudioPin[] = [];
const CURRENT_VIEWING: StudioViewing = { version: null, isComparing: false };

interface StudioState {
  /** The estudio open per workspace; null = the form for a new one. */
  openByWorkspace: Record<string, string | null>;
  /** The run that created each estudio, until its session id is known. */
  creatingRuns: Record<string, string>;
  pinsByStudio: Record<string, StudioPin[]>;
  viewingByStudio: Record<string, StudioViewing>;
  view: (studioId: string, viewing: StudioViewing) => void;
  open: (workspaceId: string, studioId: string | null) => void;
  rememberCreatingRun: (studioId: string, runId: string) => void;
  addPin: (studioId: string, pin: StudioPin) => void;
  updatePin: (studioId: string, pinId: string, note: string) => void;
  removePin: (studioId: string, pinId: string) => void;
  clearPins: (studioId: string) => void;
}

export const useStudioStore = create<StudioState>((set) => ({
  openByWorkspace: {},
  creatingRuns: {},
  pinsByStudio: {},
  viewingByStudio: {},
  view: (studioId, viewing) => set((state) => ({ viewingByStudio: { ...state.viewingByStudio, [studioId]: viewing } })),
  open: (workspaceId, studioId) => set((state) => ({ openByWorkspace: { ...state.openByWorkspace, [workspaceId]: studioId } })),
  rememberCreatingRun: (studioId, runId) => set((state) => ({ creatingRuns: { ...state.creatingRuns, [studioId]: runId } })),
  addPin: (studioId, pin) => set((state) => ({ pinsByStudio: { ...state.pinsByStudio, [studioId]: [...(state.pinsByStudio[studioId] ?? NO_PINS), pin] } })),
  updatePin: (studioId, pinId, note) =>
    set((state) => ({ pinsByStudio: { ...state.pinsByStudio, [studioId]: (state.pinsByStudio[studioId] ?? NO_PINS).map((pin) => (pin.id === pinId ? { ...pin, note } : pin)) } })),
  removePin: (studioId, pinId) =>
    set((state) => ({ pinsByStudio: { ...state.pinsByStudio, [studioId]: (state.pinsByStudio[studioId] ?? NO_PINS).filter((pin) => pin.id !== pinId) } })),
  clearPins: (studioId) => set((state) => ({ pinsByStudio: { ...state.pinsByStudio, [studioId]: NO_PINS } })),
}));

export const usePins = (studioId: string | null) => useStudioStore((state) => (studioId ? (state.pinsByStudio[studioId] ?? NO_PINS) : NO_PINS));

export const useViewing = (studioId: string | null) => useStudioStore((state) => (studioId ? (state.viewingByStudio[studioId] ?? CURRENT_VIEWING) : CURRENT_VIEWING));
