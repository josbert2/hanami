import { MOCHI_CALM_FRAME_MS, MOCHI_CALM_STATES, MOCHI_MAX_STEP_SECONDS } from "@/constants";
import { hexToUnitRgb } from "@/utils/hex-to-unit-rgb";

export interface MochiEntry {
  canvas: HTMLCanvasElement;
  state: string;
  color: string;
  emote: string;
  lookX: number | null;
  lookY: number | null;
  engine: MochiBotEngine | null;
  appliedState: string | null;
  appliedColor: string | null;
  appliedEmote: string | null;
  drawnAt: number;
  isVisible: boolean;
}

const entries = new Set<MochiEntry>();
const entryByCanvas = new WeakMap<Element, MochiEntry>();
let frameId = 0;

const visibilityObserver = new IntersectionObserver((observations) => {
  for (const observation of observations) {
    const entry = entryByCanvas.get(observation.target);
    if (entry) entry.isVisible = observation.isIntersecting;
  }
});

const applyChanges = (entry: MochiEntry, engine: MochiBotEngine) => {
  if (entry.appliedState !== entry.state) {
    engine.setState(entry.state, entry.appliedState === null);
    entry.appliedState = entry.state;
  }
  if (entry.appliedColor !== entry.color) {
    engine.bodyColor = entry.color ? hexToUnitRgb(entry.color) : null;
    entry.appliedColor = entry.color;
  }
  if (entry.appliedEmote !== entry.emote) {
    engine.setPermanentEmote(entry.emote || null);
    entry.appliedEmote = entry.emote;
  }
  if (entry.lookX !== null) engine.lookX = entry.lookX;
  if (entry.lookY !== null) engine.lookY = entry.lookY;
};

const paint = (time: number) => {
  const library = window.MochiEngine;
  if (library) {
    for (const entry of entries) {
      if (!entry.isVisible) continue;
      const engine = (entry.engine ??= new library.BotEngine());
      const baseState = library.BOT_STATES[entry.state]?.lensBase ?? entry.state;
      const isCalm = MOCHI_CALM_STATES.includes(baseState) && entry.appliedState === entry.state;
      // Sleeping or idle Mochis are drawn at ~20 fps; active ones every frame.
      if (isCalm && time - entry.drawnAt < MOCHI_CALM_FRAME_MS) continue;
      applyChanges(entry, engine);
      const stepSeconds = entry.drawnAt ? Math.min(MOCHI_MAX_STEP_SECONDS, (time - entry.drawnAt) / 1000) : 0;
      entry.drawnAt = time;
      engine.update(stepSeconds);
      const context = entry.canvas.getContext("2d");
      if (!context) continue;
      context.clearRect(0, 0, entry.canvas.width, entry.canvas.height);
      engine.draw(context, entry.canvas.width, entry.canvas.height);
    }
  }
  frameId = entries.size ? requestAnimationFrame(paint) : 0;
};

export const registerMochi = (entry: MochiEntry) => {
  entries.add(entry);
  entryByCanvas.set(entry.canvas, entry);
  visibilityObserver.observe(entry.canvas);
  if (!frameId) frameId = requestAnimationFrame(paint);
  return () => {
    entries.delete(entry);
    visibilityObserver.unobserve(entry.canvas);
  };
};
