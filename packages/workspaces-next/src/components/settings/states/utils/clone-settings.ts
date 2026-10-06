import type { StateSettings } from "../states-types";

export const cloneSettings = (settings: StateSettings): StateSettings => structuredClone(settings);
