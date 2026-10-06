import { APPEARANCE_DEFAULTS } from "@/components/settings/appearance/appearance-constants";
import { readStoredAppearance } from "@/components/settings/appearance/utils/read-stored-appearance";
import type { StateSettings } from "../states-types";
import { mochiMap } from "./mochi-map";
import { parseJsonPref } from "./parse-json-pref";
import { textMap } from "./text-map";

const text = (source: Record<string, string | number>, key: keyof typeof APPEARANCE_DEFAULTS) => String(source[key] ?? APPEARANCE_DEFAULTS[key]);

// The saved Estados settings (what «Aplicar» wrote), read from lens-ws-appearance.
export const stateSettingsFrom = (source: Record<string, string | number> = readStoredAppearance()): StateSettings => ({
  stateUnify: text(source, "stateUnify"),
  statePalette: text(source, "statePalette"),
  stateColors: textMap(parseJsonPref(source.stateColors)),
  stateLoaders: textMap(parseJsonPref(source.stateLoaders)),
  stateMochi: mochiMap(parseJsonPref(source.stateMochi)),
  loader: text(source, "loader"),
  loaderColor: text(source, "loaderColor"),
  stateTemplate: text(source, "stateTemplate"),
});
