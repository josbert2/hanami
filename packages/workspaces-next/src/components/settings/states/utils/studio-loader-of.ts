import type { StateSettings } from "../states-types";

// The loader each state shows: Trabajando is the main one, Subagente its own (or Trabajando's); the rest none.
export const studioLoaderOf = (draft: StateSettings, stateKey: string) => {
  if (stateKey === "working") return draft.loader;
  if (stateKey === "subagent") return draft.stateLoaders.subagent || draft.loader;
  return "none";
};
