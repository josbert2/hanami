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
