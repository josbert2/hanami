interface MochiBotEngine {
  bodyColor: number[] | null;
  lookX: number;
  lookY: number;
  setState: (state: string, isInstant?: boolean) => void;
  setPermanentEmote: (emote: string | null) => void;
  update: (stepSeconds: number) => void;
  draw: (context: CanvasRenderingContext2D, width: number, height: number) => void;
}

interface MochiStateConfig {
  lensBase?: string;
}

interface MochiEngineLibrary {
  BotEngine: new () => MochiBotEngine;
  BOT_STATES: Record<string, MochiStateConfig>;
}

interface Window {
  MochiEngine?: MochiEngineLibrary;
}
