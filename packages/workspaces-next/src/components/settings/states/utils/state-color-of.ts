import { HEX_COLOR } from "../states-constants";
import type { StateSettings } from "../states-types";
import { paletteColor } from "./palette-color";

export const stateColorOf = (settings: StateSettings, key: string) => {
  const own = settings.stateColors[key] ?? "";
  return HEX_COLOR.test(own) ? own : paletteColor(settings.statePalette, key);
};
