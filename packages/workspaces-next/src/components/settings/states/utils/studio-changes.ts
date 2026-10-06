import type { StateSettings } from "../states-types";

const SCALAR_KEYS = ["stateUnify", "statePalette", "loader", "loaderColor"] as const;
const MAP_KEYS = ["stateColors", "stateLoaders", "stateMochi"] as const;

// How many things differ from what is saved: each scalar, and each state inside the maps.
export const studioChanges = (draft: StateSettings, saved: StateSettings) => {
  let count = SCALAR_KEYS.filter((key) => draft[key] !== saved[key]).length;
  for (const map of MAP_KEYS) {
    const draftMap: Record<string, unknown> = draft[map];
    const savedMap: Record<string, unknown> = saved[map];
    for (const key of new Set([...Object.keys(draftMap), ...Object.keys(savedMap)])) {
      if (JSON.stringify(draftMap[key]) !== JSON.stringify(savedMap[key])) count += 1;
    }
  }
  return count;
};

export const changesLabel = (count: number) => (count === 0 ? "Sin cambios" : count === 1 ? "1 cambio sin aplicar" : `${count} cambios sin aplicar`);
