import { MOCHI_ANIMS, MOCHI_DEFAULT_ANIM } from "../states-constants";
import type { StateSettings } from "../states-types";

export const mochiAnimOf = (settings: StateSettings, key: string) => {
  const anim = settings.stateMochi[key]?.anim;
  return MOCHI_ANIMS.some(([id]) => id === anim) && anim ? anim : (MOCHI_DEFAULT_ANIM[key] ?? "idle");
};
