import { signal } from "@preact/signals";
import { COMPANION_MODULE_ENDPOINT, WORKSPACES_COMPANION_URL } from "~web/constants";
import { buildLensApiUrl } from "./build-lens-api-url";

// A character kept on this machine (served by the lens dev server from ~/.config/react-scan-lens/companion.mjs)
// replaces Iris in the island. Any module whose engine follows this shape works.
export interface CompanionEngine {
  lookX: number;
  lookY: number;
  // Paints the body in one color ([r, g, b] from 0 to 1); null keeps each state's own color.
  bodyColor?: Array<number> | null;
  setState: (state: string) => void;
  update: (elapsedSeconds: number) => void;
  draw: (context: CanvasRenderingContext2D, width: number, height: number) => void;
  triggerEmote?: (emote: string, durationSeconds?: number) => void;
  // Optional reactions; a character without them simply doesn't react.
  greet?: () => void;
  gulp?: () => void;
  slap?: () => void;
  squash?: () => void;
  onDizzy?: () => void;
}

export interface CompanionSound {
  setEnabled: (isEnabled: boolean) => void;
  setVolume: (volume: number) => void;
  play: (soundName: string) => void;
}

interface CompanionModule {
  BotEngine?: new () => CompanionEngine;
  BOT_STATES?: Record<string, unknown>;
  Sound?: CompanionSound;
}

export interface LocalCompanion {
  Engine: new () => CompanionEngine;
  stateNames: Array<string>;
  sound: CompanionSound | null;
}

export const signalLocalCompanion = /* @__PURE__ */ signal<LocalCompanion | null>(null);

// The engine on screen, so settings can make it react (emotes) without owning the canvas.
let activeEngine: CompanionEngine | null = null;
export const setActiveCompanionEngine = (engine: CompanionEngine | null) => {
  activeEngine = engine;
};
export const triggerCompanionEmote = (emote: string) => activeEngine?.triggerEmote?.(emote);
export const getActiveCompanionEngine = () => activeEngine;

let hasRequested = false;

export const loadLocalCompanion = () => {
  if (hasRequested) return;
  hasRequested = true;
  const lensModuleUrl = buildLensApiUrl(COMPANION_MODULE_ENDPOINT);
  // The lens server first; when it isn't running, Workspaces serves the same file, so Mochi doesn't turn into Iris.
  import(/* @vite-ignore */ lensModuleUrl)
    .catch(() => import(/* @vite-ignore */ WORKSPACES_COMPANION_URL))
    .then(
      (companionModule: CompanionModule) => {
        if (typeof companionModule.BotEngine !== "function") return;
        signalLocalCompanion.value = {
          Engine: companionModule.BotEngine,
          stateNames: Object.keys(companionModule.BOT_STATES ?? {}),
          sound: companionModule.Sound ?? null,
        };
      },
      () => {
        // No local character anywhere: the island keeps Iris.
      },
    );
};
