import { create } from "zustand";
import { useShallow } from "zustand/react/shallow";
import { readStoredJson } from "@/utils/read-stored-json";
import { readStoredText } from "@/utils/read-stored-text";
import {
  OPEN_SURFACES_STORAGE_KEY,
  SURFACE_STORAGE_KEY,
  SURFACE_TITLES,
  TERMINAL_OUTPUT_LIMIT_CHARS,
} from "./side-panel-constants";
import type { Surface, SurfaceId, Terminal } from "./side-panel-types";
import { autoPreviewUrl } from "./utils/auto-preview-url";
import { normalizeUrl } from "./utils/normalize-url";
import { writeStored } from "./utils/write-stored";

interface SidePanelState {
  isOpen: boolean;
  surface: Surface;
  openSurfaces: SurfaceId[];
  workspaceId: string | null;
  previewUrl: string;
  previewReloads: number;
  filesPath: string;
  openFilePath: string | null;
  flashDiffFile: string | null;
  terminals: Terminal[];
  activeTerminalId: string | null;
  isAddingTerminal: boolean;
  suggestions: string[];
  setOpen: (isOpen: boolean) => void;
  toggle: () => void;
  setSurface: (surface: Surface) => void;
  closeSurface: (surface: SurfaceId) => void;
  enterWorkspace: (workspaceId: string | null) => void;
  setPreviewUrl: (url: string) => void;
  reloadPreview: () => void;
  setFilesPath: (path: string) => void;
  setOpenFilePath: (path: string | null) => void;
  setFlashDiffFile: (path: string | null) => void;
  receiveTerminals: (workspaceId: string, terminals: Terminal[], suggestions: string[]) => void;
  receiveTerminal: (terminal: Terminal) => void;
  appendTerminalOutput: (terminalId: string, chunk: string) => void;
  removeTerminal: (terminalId: string) => void;
  clearTerminalOutput: (terminalId: string) => void;
  selectTerminal: (terminalId: string) => void;
  setAddingTerminal: (isAdding: boolean) => void;
}

const isSurfaceId = (value: unknown): value is SurfaceId =>
  typeof value === "string" && value !== "menu" && value in SURFACE_TITLES;
const isSurface = (value: unknown): value is Surface => value === "menu" || isSurfaceId(value);
const storedSurface = (): Surface => {
  const saved = readStoredText(SURFACE_STORAGE_KEY);
  return isSurface(saved) ? saved : "menu";
};
const storedOpenSurfaces = (): SurfaceId[] => {
  const saved = readStoredJson<unknown>(OPEN_SURFACES_STORAGE_KEY, []);
  return Array.isArray(saved) ? saved.filter(isSurfaceId) : [];
};
const withAutoPreview = (previewUrl: string, terminals: Terminal[]) => {
  if (previewUrl) return previewUrl;
  const url = autoPreviewUrl(terminals);
  return url ? normalizeUrl(url) : "";
};

// The side pane (legacy "dev-pane"): open or not, the surface on screen, the tabs you opened and the per-workspace
// state the surfaces share (the preview's URL, the files you browse, the terminals with their output).
export const useSidePanelStore = create<SidePanelState>((set, get) => ({
  isOpen: false,
  surface: storedSurface(),
  openSurfaces: storedOpenSurfaces(),
  workspaceId: null,
  previewUrl: "",
  previewReloads: 0,
  filesPath: "",
  openFilePath: null,
  flashDiffFile: null,
  terminals: [],
  activeTerminalId: null,
  isAddingTerminal: false,
  suggestions: [],
  setOpen: (isOpen) => {
    set({ isOpen });
    if (isOpen) get().setSurface(storedSurface());
  },
  toggle: () => get().setOpen(!get().isOpen),
  setSurface: (surface) => {
    const { openSurfaces } = get();
    const nextOpen =
      surface !== "menu" && !openSurfaces.includes(surface)
        ? [...openSurfaces, surface]
        : openSurfaces;
    if (nextOpen !== openSurfaces) writeStored(OPEN_SURFACES_STORAGE_KEY, nextOpen);
    writeStored(SURFACE_STORAGE_KEY, surface);
    set({ surface, openSurfaces: nextOpen });
  },
  closeSurface: (surface) => {
    const { openSurfaces, surface: current } = get();
    const index = openSurfaces.indexOf(surface);
    if (index < 0) return;
    const nextOpen = openSurfaces.filter((candidate) => candidate !== surface);
    writeStored(OPEN_SURFACES_STORAGE_KEY, nextOpen);
    set({ openSurfaces: nextOpen });
    if (surface === current) get().setSurface(nextOpen[index] ?? nextOpen[index - 1] ?? "menu");
  },
  enterWorkspace: (workspaceId) => {
    if (get().workspaceId === workspaceId) return;
    set({
      workspaceId,
      filesPath: "",
      openFilePath: null,
      previewUrl: "",
      terminals: [],
      activeTerminalId: null,
      suggestions: [],
    });
  },
  setPreviewUrl: (url) => set({ previewUrl: normalizeUrl(url) }),
  reloadPreview: () => set((current) => ({ previewReloads: current.previewReloads + 1 })),
  setFilesPath: (filesPath) => set({ filesPath }),
  setOpenFilePath: (openFilePath) => set({ openFilePath }),
  setFlashDiffFile: (flashDiffFile) => set({ flashDiffFile }),
  receiveTerminals: (workspaceId, terminals, suggestions) =>
    set((current) => {
      const activeTerminalId = terminals.some(
        (terminal) => terminal.id === current.activeTerminalId,
      )
        ? current.activeTerminalId
        : (terminals.at(-1)?.id ?? null);
      return {
        workspaceId,
        terminals,
        suggestions,
        activeTerminalId,
        previewUrl: withAutoPreview(current.previewUrl, terminals),
      };
    }),
  receiveTerminal: (terminal) =>
    set((current) => {
      if (terminal.workspaceId !== current.workspaceId) return current;
      const previous = current.terminals.find((candidate) => candidate.id === terminal.id);
      const merged = {
        ...previous,
        ...terminal,
        output: previous?.output ?? terminal.output ?? "",
      };
      const terminals = previous
        ? current.terminals.map((candidate) => (candidate.id === terminal.id ? merged : candidate))
        : [...current.terminals, merged];
      return { terminals, previewUrl: withAutoPreview(current.previewUrl, terminals) };
    }),
  appendTerminalOutput: (terminalId, chunk) =>
    set((current) => {
      if (!current.terminals.some((terminal) => terminal.id === terminalId)) return current;
      return {
        terminals: current.terminals.map((terminal) =>
          terminal.id === terminalId
            ? {
                ...terminal,
                output: ((terminal.output ?? "") + chunk).slice(-TERMINAL_OUTPUT_LIMIT_CHARS),
              }
            : terminal,
        ),
      };
    }),
  removeTerminal: (terminalId) =>
    set((current) => {
      const terminals = current.terminals.filter((terminal) => terminal.id !== terminalId);
      return {
        terminals,
        activeTerminalId:
          current.activeTerminalId === terminalId
            ? (terminals.at(-1)?.id ?? null)
            : current.activeTerminalId,
      };
    }),
  clearTerminalOutput: (terminalId) =>
    set((current) => ({
      terminals: current.terminals.map((terminal) =>
        terminal.id === terminalId ? { ...terminal, output: "" } : terminal,
      ),
    })),
  selectTerminal: (activeTerminalId) => set({ activeTerminalId, isAddingTerminal: false }),
  setAddingTerminal: (isAddingTerminal) => set({ isAddingTerminal }),
}));

export const sidePanelActions = () => useSidePanelStore.getState();

// What the thread's header needs: whether the pane is open and how to toggle it.
export const useSidePanel = () =>
  useSidePanelStore(
    useShallow((state) => ({
      isOpen: state.isOpen,
      surface: state.surface,
      toggle: state.toggle,
      setOpen: state.setOpen,
      setSurface: state.setSurface,
    })),
  );
