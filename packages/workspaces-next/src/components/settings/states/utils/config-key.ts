import type { StateSettings } from "../states-types";

type SortedEntries = [string, unknown][];

const sortedEntries = (object: object | undefined): SortedEntries =>
  Object.entries(object ?? {})
    .sort(([first], [second]) => (first < second ? -1 : first > second ? 1 : 0))
    .map(([key, value]) => [key, value && typeof value === "object" ? sortedEntries(value) : value]);

// One string per look, so a template matches the draft whatever the order of its maps.
export const configKey = (settings: StateSettings) =>
  JSON.stringify([settings.stateUnify, settings.statePalette, sortedEntries(settings.stateColors), sortedEntries(settings.stateLoaders), sortedEntries(settings.stateMochi), settings.loader, settings.loaderColor]);
