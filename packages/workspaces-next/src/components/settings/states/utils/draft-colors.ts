import { STATE_KEYS } from "../states-constants";
import type { StateSettings } from "../states-types";
import { stateColorOf } from "./state-color-of";

export const draftColors = (settings: StateSettings): Record<string, string> => Object.fromEntries(STATE_KEYS.map((key) => [key, stateColorOf(settings, key)]));
