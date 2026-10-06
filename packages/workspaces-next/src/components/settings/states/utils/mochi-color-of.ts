import { HEX_COLOR } from "../states-constants";
import type { StateSettings } from "../states-types";
import { stateColorOf } from "./state-color-of";

// The color Mochi takes in a state: your own, else the state's (with "unificar" on), else the engine's.
export const mochiColorOf = (settings: StateSettings, key: string) => {
  const own = settings.stateMochi[key]?.color ?? "";
  if (HEX_COLOR.test(own)) return own;
  return settings.stateUnify !== "off" ? stateColorOf(settings, key) : null;
};
