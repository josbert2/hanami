interface MochiBotEngine {
  bodyColor: number[] | null;
  lookX: number;
  lookY: number;
  setState: (state: string, isInstant?: boolean) => void;
  setPermanentEmote: (emote: string | null) => void;
  update: (stepSeconds: number) => void;
  draw: (context: CanvasRenderingContext2D, width: number, height: number) => void;
  slap?: () => void;
  greet?: () => void;
  triggerEmote?: (emote: string, seconds: number) => void;
  onDizzy?: (() => void) | null;
  // The finished state's roll; overridden for one setState when Mochi dances instead.
  doRoll?: (durationMs: number, turns: number) => void;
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
