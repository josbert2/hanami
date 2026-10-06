import { create } from "zustand";
import { notify } from "@/components/notify/notify";
import { APPEARANCE_DEFAULTS, PRO_LOADERS } from "@/components/settings/appearance/appearance-constants";
import { useAppearanceStore } from "@/components/settings/appearance/appearance-store";
import { applyStateTheme } from "./state-mochis";
import { HEX_COLOR, MAX_SAVED_ENTRIES, MINE_PREFIX, MOCHI_DEFAULT_ANIM, STATE_KEYS } from "./states-constants";
import type { MochiChoice, StateSettings, StudioTab } from "./states-types";
import { allTemplates } from "./utils/all-templates";
import { cloneSettings } from "./utils/clone-settings";
import { draftColors } from "./utils/draft-colors";
import { nextSavedName } from "./utils/next-saved-name";
import { paletteColor } from "./utils/palette-color";
import { savedPalettes, storePalettes } from "./utils/saved-palettes";
import { savedTemplates, storeTemplates } from "./utils/saved-templates";
import { stateSettingsFrom } from "./utils/state-settings-from";

interface StudioState {
  draft: StateSettings;
  tab: StudioTab;
  openKey: string | null;
  hexDraft: Record<string, string>;
  mochiHexDraft: Record<string, string>;
  family: string | null;
  isDemoOpen: boolean;
  demoSpeed: string;
  savedVersion: number;
}

const saved = stateSettingsFrom();

// The Loaders tab opens on Pro, or on the family of the saved loader when it isn't a Pro one.
export const studioFamilyFor = (family: string | null, familyPrefixes: string[]) => {
  if (family) return family;
  if (PRO_LOADERS.some((option) => option.id === saved.loader)) return "pro-";
  return familyPrefixes.find((prefix) => saved.loader.startsWith(prefix)) ?? familyPrefixes[0] ?? "px-";
};

// Everything you touch goes to a draft that only the preview shows; «Aplicar» saves it in the appearance prefs and
// «Descartar» goes back to what is saved. It lives as long as the app, like the legacy `studio`.
export const useStatesStudio = create<StudioState>(() => ({
  draft: cloneSettings(saved),
  tab: "templates",
  openKey: null,
  hexDraft: {},
  mochiHexDraft: {},
  family: null,
  isDemoOpen: false,
  demoSpeed: "normal",
  savedVersion: 0,
}));

const withoutKey = <Value>(record: Record<string, Value>, key: string) => Object.fromEntries(Object.entries(record).filter(([name]) => name !== key));

const changeDraft = (recipe: (draft: StateSettings) => void) => {
  const draft = cloneSettings(useStatesStudio.getState().draft);
  recipe(draft);
  useStatesStudio.setState({ draft });
};

export const setStudioTab = (tab: StudioTab) => useStatesStudio.setState({ tab });
export const setStudioFamily = (family: string) => useStatesStudio.setState({ family });
export const toggleStudioRow = (key: string) => useStatesStudio.setState((state) => ({ openKey: state.openKey === key ? null : key }));
export const setDemoOpen = (isDemoOpen: boolean) => useStatesStudio.setState({ isDemoOpen });
export const setDemoSpeed = (demoSpeed: string) => useStatesStudio.setState({ demoSpeed });

export const discardStudio = () => useStatesStudio.setState({ draft: cloneSettings(stateSettingsFrom()), hexDraft: {}, mochiHexDraft: {} });

export const setStudioColor = (key: string, hex: string) => {
  changeDraft((draft) => {
    const base = paletteColor(draft.statePalette, key);
    if (hex.toLowerCase() === base.toLowerCase() && draft.statePalette !== "custom") draft.stateColors = withoutKey(draft.stateColors, key);
    else draft.stateColors[key] = hex.toLowerCase();
  });
  useStatesStudio.setState((state) => ({ hexDraft: withoutKey(state.hexDraft, key) }));
};

export const resetStudioColor = (key: string) => {
  changeDraft((draft) => {
    draft.stateColors = withoutKey(draft.stateColors, key);
  });
  useStatesStudio.setState((state) => ({ hexDraft: withoutKey(state.hexDraft, key) }));
};

export const setStudioMochi = (key: string, patch: MochiChoice) =>
  changeDraft((draft) => {
    const next: MochiChoice = { ...draft.stateMochi[key], ...patch };
    if (!next.anim || next.anim === MOCHI_DEFAULT_ANIM[key]) delete next.anim;
    if (!next.color) delete next.color;
    draft.stateMochi = Object.keys(next).length ? { ...draft.stateMochi, [key]: next } : withoutKey(draft.stateMochi, key);
  });

export const pickStudioMochiColor = (key: string, color: string) => {
  setStudioMochi(key, { color });
  useStatesStudio.setState((state) => ({ mochiHexDraft: withoutKey(state.mochiHexDraft, key) }));
};

// Hex fields: a valid color goes to the draft right away; anything else only shows the inline error.
export const typeStudioHex = (key: string, typed: string) => {
  if (HEX_COLOR.test(typed)) return setStudioColor(key, typed);
  useStatesStudio.setState((state) => ({ hexDraft: { ...state.hexDraft, [key]: typed } }));
};

export const typeStudioMochiHex = (key: string, typed: string) => {
  if (HEX_COLOR.test(typed) || typed === "") return pickStudioMochiColor(key, typed.toLowerCase());
  useStatesStudio.setState((state) => ({ mochiHexDraft: { ...state.mochiHexDraft, [key]: typed } }));
};

export const toggleStudioUnify = () =>
  changeDraft((draft) => {
    draft.stateUnify = draft.stateUnify === "off" ? "on" : "off";
  });

export const pickStudioPalette = (paletteId: string) => {
  if (paletteId === "custom") {
    changeDraft((draft) => {
      draft.stateColors = draftColors(draft);
      draft.statePalette = "custom";
    });
    useStatesStudio.setState((state) => ({ tab: "states", openKey: state.openKey ?? "working" }));
    return;
  }
  changeDraft((draft) => {
    draft.statePalette = paletteId;
    draft.stateColors = {};
  });
  useStatesStudio.setState({ hexDraft: {} });
};

export const applySavedPalette = (paletteId: string) => {
  const palette = savedPalettes().find((candidate) => candidate.id === paletteId);
  if (!palette) return;
  changeDraft((draft) => {
    draft.statePalette = "custom";
    draft.stateColors = Object.fromEntries(STATE_KEYS.flatMap((name) => (HEX_COLOR.test(palette.colors[name] ?? "") ? [[name, palette.colors[name] ?? ""]] : [])));
  });
};

const bumpSaved = () => useStatesStudio.setState((state) => ({ savedVersion: state.savedVersion + 1 }));

export const deleteSavedPalette = (paletteId: string) => {
  storePalettes(savedPalettes().filter((palette) => palette.id !== paletteId));
  bumpSaved();
};

export const saveDraftAsPalette = () => {
  const list = savedPalettes();
  const name = nextSavedName("Mi paleta", list.map((palette) => palette.name));
  storePalettes([...list, { id: Date.now().toString(36), name, colors: draftColors(useStatesStudio.getState().draft) }].slice(-MAX_SAVED_ENTRIES));
  bumpSaved();
  notify({ kind: "info", title: "Paleta guardada", body: `Quedó como «${name}» en Mis paletas.` });
};

export const loadStudioTemplate = (templateId: string, loaderIds: string[]) => {
  const template = allTemplates().find((candidate) => candidate.id === templateId);
  if (!template) return;
  const draft: StateSettings = { ...cloneSettings(template.settings), stateTemplate: templateId };
  if (!loaderIds.includes(draft.loader)) draft.loader = APPEARANCE_DEFAULTS.loader;
  useStatesStudio.setState({ draft, hexDraft: {}, mochiHexDraft: {} });
};

export const deleteSavedTemplate = (templateId: string) => {
  storeTemplates(savedTemplates().filter((template) => `${MINE_PREFIX}${template.id}` !== templateId));
  bumpSaved();
};

export const saveDraftAsTemplate = () => {
  const list = savedTemplates();
  const name = nextSavedName("Mi plantilla", list.map((template) => template.name));
  const id = Date.now().toString(36);
  const draft = cloneSettings(useStatesStudio.getState().draft);
  const settings: StateSettings = { stateUnify: draft.stateUnify, statePalette: draft.statePalette, stateColors: draft.stateColors, stateLoaders: draft.stateLoaders, stateMochi: draft.stateMochi, loader: draft.loader, loaderColor: draft.loaderColor };
  storeTemplates([...list, { id, name, settings }].slice(-MAX_SAVED_ENTRIES));
  changeDraft((next) => {
    next.stateTemplate = `${MINE_PREFIX}${id}`;
  });
  bumpSaved();
  notify({ kind: "info", title: "Plantilla guardada", body: `Quedó como «${name}» en Mis plantillas.` });
};

export const pickStudioLoader = (stateKey: string, loaderId: string) =>
  changeDraft((draft) => {
    if (stateKey === "working") draft.loader = loaderId;
    else if (loaderId) draft.stateLoaders[stateKey] = loaderId;
    else draft.stateLoaders = withoutKey(draft.stateLoaders, stateKey);
  });

export const setDraftValue = (key: "loader" | "loaderColor", value: string) =>
  changeDraft((draft) => {
    draft[key] = value;
  });

const mapPref = (map: object) => (Object.keys(map).length ? JSON.stringify(map) : "");

export const applyStudio = () => {
  const { draft } = useStatesStudio.getState();
  useAppearanceStore.getState().setAppearance({
    stateUnify: draft.stateUnify,
    statePalette: draft.statePalette,
    stateColors: mapPref(draft.stateColors),
    stateLoaders: mapPref(draft.stateLoaders),
    stateMochi: mapPref(draft.stateMochi),
    loader: draft.loader,
    loaderColor: draft.loaderColor,
    stateTemplate: draft.stateTemplate ?? "",
  });
  applyStateTheme();
  document.dispatchEvent(new Event("lens-states-applied"));
  discardStudio();
};
