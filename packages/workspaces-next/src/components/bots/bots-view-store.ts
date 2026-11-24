import { create } from "zustand";
import { readStoredJson } from "@/utils/read-stored-json";
import { savePref } from "@/utils/save-pref";

// Cómo se ven los bots en la barra (el menú «Opciones de bots», como el de Orca): mascotas en fila o lista con sus
// chats, el orden y qué se oculta. Se guarda con las demás preferencias.
export type BotsView = "mascotas" | "lista" | "compacta";
export type BotsSort = "manual" | "actividad" | "reciente" | "nombre";

interface BotsViewPrefs {
  view: BotsView;
  sort: BotsSort;
  hidePaused: boolean;
  hideSleeping: boolean;
  /** «Compacta»: the faces row unfolded into the mascots strip. */
  isCompactOpen: boolean;
}

interface BotsViewState extends BotsViewPrefs {
  set: (changes: Partial<BotsViewPrefs>) => void;
}

const KEY = "lens-ws-bots-view";
const DEFAULTS: BotsViewPrefs = { view: "mascotas", sort: "manual", hidePaused: false, hideSleeping: false, isCompactOpen: false };

export const useBotsViewStore = create<BotsViewState>((set, get) => ({
  ...DEFAULTS,
  ...readStoredJson<Partial<BotsViewPrefs>>(KEY, {}),
  set: (changes) => {
    set(changes);
    const { view, sort, hidePaused, hideSleeping, isCompactOpen } = get();
    savePref(KEY, { view, sort, hidePaused, hideSleeping, isCompactOpen });
  },
}));
