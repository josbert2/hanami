import { create } from "zustand";
import { APPEARANCE_STORAGE_KEY } from "@/components/settings/appearance/appearance-constants";
import { hexToUnitRgb } from "@/utils/hex-to-unit-rgb";
import { HEX_COLOR, RUN_STATE_TO_MOCHI, STATE_KEYS } from "./states-constants";
import type { StateSettings } from "./states-types";
import { mochiAnimOf } from "./utils/mochi-anim-of";
import { mochiColorOf } from "./utils/mochi-color-of";
import { stateKeyOf } from "./utils/state-key-of";
import { stateSettingsFrom } from "./utils/state-settings-from";

interface LiveMochiState {
  prefix: string;
}

interface MochiRunLike {
  state?: string;
  activity?: string;
}

let pristineStates: Record<string, MochiStateConfig> | null = null;
let isEnginePatched = false;
let liveVersion = 0;

// Our states ("<prefix>-working"…) ride on one of the engine's: its face and one-shot moves, with our color and badge.
const patchMochiEngine = (library: MochiEngineLibrary) => {
  if (isEnginePatched) return;
  isEnginePatched = true;
  const prototype = library.BotEngine.prototype;
  const originalSetState = prototype.setState;
  // A function expression, not an arrow: the engine calls it with the Mochi as `this`.
  prototype.setState = function setState(this: MochiBotEngine, name: string, isInstant = false) {
    const custom = library.BOT_STATES[name];
    if (!custom?.lensBase) return originalSetState.call(this, name, isInstant || Boolean(this.cfg?.lensBase));
    originalSetState.call(this, custom.lensBase, isInstant);
    this.cfg = custom;
    this.colT = custom.color;
    this.setBadge(custom.badge);
  };
};

const ownStateConfig = (base: MochiStateConfig, anim: string, hex: string | null): MochiStateConfig => {
  const color = hex ? hexToUnitRgb(hex) : base.color;
  return { ...base, color, badge: base.badge && color ? { ...base.badge, color } : null, lensBase: anim };
};

const engineWithPristine = () => {
  const library = window.MochiEngine;
  if (!library?.BOT_STATES || !library.BotEngine) return null;
  pristineStates ??= Object.fromEntries(Object.entries(library.BOT_STATES).map(([name, config]) => [name, { ...config }]));
  patchMochiEngine(library);
  return { library, pristine: pristineStates };
};

// Registers "<prefix>-<state>" in the engine; a new prefix each time, so every Mochi on screen switches over.
export const registerMochiStates = (prefix: string, settings: StateSettings) => {
  const engine = engineWithPristine();
  if (!engine) return false;
  for (const key of STATE_KEYS) {
    const anim = mochiAnimOf(settings, key);
    const base = engine.pristine[anim] ?? engine.pristine.idle;
    if (base) engine.library.BOT_STATES[`${prefix}-${key}`] = ownStateConfig(base, anim, mochiColorOf(settings, key));
  }
  return true;
};

// The chips of one state in Por estado: every engine animation, all in that state's Mochi color.
export const registerMochiAnims = (prefix: string, hex: string | null, anims: string[]) => {
  const engine = engineWithPristine();
  if (!engine) return false;
  for (const anim of anims) {
    const base = engine.pristine[anim];
    if (base) engine.library.BOT_STATES[`${prefix}-${anim}`] = ownStateConfig(base, anim, hex && HEX_COLOR.test(hex) ? hex : null);
  }
  return true;
};

export const useLiveMochiStore = create<LiveMochiState>(() => ({ prefix: "" }));

// Saved prefs → the page: single colors inline on <html> as --state-*, and the Mochi states of the island.
export const applyStateTheme = () => {
  const settings = stateSettingsFrom();
  const root = document.documentElement;
  for (const key of STATE_KEYS) {
    const own = settings.stateColors[key] ?? "";
    if (HEX_COLOR.test(own)) root.style.setProperty(`--state-${key}`, own);
    else root.style.removeProperty(`--state-${key}`);
  }
  liveVersion += 1;
  const usesOwnMochi = settings.stateUnify !== "off" || Object.keys(settings.stateMochi).length > 0;
  const prefix = `lens${liveVersion}`;
  useLiveMochiStore.setState({ prefix: usesOwnMochi && registerMochiStates(prefix, settings) ? prefix : "" });
};

// Call once at boot: applies the saved look and keeps it current. Working follows the accent, so a new accent or
// theme recolors Mochi, and so does a change from another tab («Aplicar» calls applyStateTheme itself).
export const startStateTheme = () => {
  applyStateTheme();
  const observer = new MutationObserver(applyStateTheme);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-accent", "data-theme"] });
  const onStorage = (event: StorageEvent) => (event.key === null || event.key === APPEARANCE_STORAGE_KEY) && applyStateTheme();
  window.addEventListener("storage", onStorage);
  return () => {
    observer.disconnect();
    window.removeEventListener("storage", onStorage);
  };
};

// The legacy mochiStateFor: the island's Mochi in our per-state look, or the engine's own state when Estados is off.
export const mochiStateFor = (prefix: string, runState: string, run: MochiRunLike | null | undefined, attention: string | null | undefined) => {
  const key = prefix ? stateKeyOf(runState, run, attention) : null;
  return key ? `${prefix}-${key}` : (RUN_STATE_TO_MOCHI[runState] ?? "idle");
};

export const useMochiStateFor = () => {
  const prefix = useLiveMochiStore((state) => state.prefix);
  return (runState: string, run: MochiRunLike | null | undefined, attention: string | null | undefined) => mochiStateFor(prefix, runState, run, attention);
};
