import { signal } from "@preact/signals";
import { COMPANION_MODULE_ENDPOINT } from "~web/constants";
import { buildLensApiUrl } from "./build-lens-api-url";

// A character kept on this machine (served by the lens dev server from ~/.config/react-scan-lens/companion.mjs)
// replaces Iris in the island. Any module whose engine follows this shape works.
export interface CompanionEngine {
  lookX: number;
  lookY: number;
  setState: (state: string) => void;
  update: (elapsedSeconds: number) => void;
  draw: (context: CanvasRenderingContext2D, width: number, height: number) => void;
}

interface CompanionModule {
  BotEngine?: new () => CompanionEngine;
}

export const signalCompanionEngine = /* @__PURE__ */ signal<(new () => CompanionEngine) | null>(
  null,
);

let hasRequested = false;

export const loadLocalCompanion = () => {
  if (hasRequested) return;
  hasRequested = true;
  const moduleUrl = buildLensApiUrl(COMPANION_MODULE_ENDPOINT);
  import(/* @vite-ignore */ moduleUrl).then(
    (companionModule: CompanionModule) => {
      if (typeof companionModule.BotEngine === "function")
        signalCompanionEngine.value = companionModule.BotEngine;
    },
    () => {
      // No local character: the island keeps Iris.
    },
  );
};
