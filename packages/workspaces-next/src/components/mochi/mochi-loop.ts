import { MOCHI_CALM_FRAME_MS, MOCHI_CALM_STATES, MOCHI_DANCE_MS, MOCHI_LITE_FRAME_MS, MOCHI_MAX_STEP_SECONDS } from "@/constants";
import { isLiteMode } from "@/utils/lite-mode";
import { hexToUnitRgb } from "@/utils/hex-to-unit-rgb";
import { mochiPrefs, prefersReducedMotion } from "./mochi-prefs";

// Where a Mochi lives, for the moments that only some of them play: the island and the hero greet and swallow an
// upload; the rest just wear their accessories and dance.
export type MochiStage = "island" | "hero";

export interface MochiEntry {
  canvas: HTMLCanvasElement;
  state: string;
  color: string;
  emote: string;
  // The workspace's accessories as "crown,scarf" (mochiOutfitFor); empty for none.
  outfit?: string;
  stage?: MochiStage;
  lookX: number | null;
  lookY: number | null;
  engine: MochiBotEngine | null;
  appliedState: string | null;
  appliedColor: string | null;
  appliedEmote: string | null;
  appliedOutfit?: string | null;
  danceUntil?: number;
  drawnAt: number;
  isVisible: boolean;
}

const entries = new Set<MochiEntry>();
const entryByCanvas = new WeakMap<Element, MochiEntry>();
let frameId = 0;
let timerId = 0;
let hasGreetedThisLoad = false;

const visibilityObserver = new IntersectionObserver((observations) => {
  for (const observation of observations) {
    const entry = entryByCanvas.get(observation.target);
    if (entry) entry.isVisible = observation.isIntersecting;
  }
});

const baseStateOf = (library: MochiEngineLibrary, state: string) => library.BOT_STATES[state]?.lensBase ?? state;

const wearOutfit = (extras: MochiExtrasLibrary, engine: MochiBotEngine, outfit: string, isAnimated: boolean) => {
  const ids = outfit ? outfit.split(",") : [];
  if (extras.setOutfits) extras.setOutfits(engine, ids, { animated: isAnimated });
  else extras.setOutfit(engine, ids[0] ?? null, { animated: isAnimated });
};

// A run that just finished: Mochi dances for a few seconds instead of the engine's roll (setState("finished")
// rolls; the roll is skipped for that one call). Never with reduced motion: then the state changes as always.
const canDance = (extras: MochiExtrasLibrary | undefined): extras is MochiExtrasLibrary => Boolean(extras) && mochiPrefs().dance && !prefersReducedMotion();

const applyChanges = (library: MochiEngineLibrary, entry: MochiEntry, engine: MochiBotEngine, time: number) => {
  const extras = window.MochiExtras;
  if (entry.appliedState !== entry.state) {
    const isFinishing = entry.appliedState !== null && baseStateOf(library, entry.state) === "finished" && baseStateOf(library, entry.appliedState) !== "finished";
    if (isFinishing && canDance(extras)) {
      engine.doRoll = () => {};
      try {
        engine.setState(entry.state);
      } finally {
        delete engine.doRoll;
      }
      extras.setDancing(engine, true);
      entry.danceUntil = time + MOCHI_DANCE_MS;
    } else engine.setState(entry.state, entry.appliedState === null);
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
  const outfit = mochiPrefs().outfits ? (entry.outfit ?? "") : "";
  if (extras && (entry.appliedOutfit ?? "") !== outfit) {
    wearOutfit(extras, engine, outfit, entry.appliedOutfit !== undefined && entry.appliedOutfit !== null && !prefersReducedMotion());
    entry.appliedOutfit = outfit;
  } else if (entry.appliedOutfit === undefined) entry.appliedOutfit = outfit;
  if (entry.danceUntil && time >= entry.danceUntil) {
    extras?.setDancing(engine, false);
    entry.danceUntil = 0;
  }
  if (entry.lookX !== null) engine.lookX = entry.lookX;
  if (entry.lookY !== null) engine.lookY = entry.lookY;
};

// The greeting v2: once per page load on the first island or hero Mochi drawn, and every time a hero appears.
const greetOnStart = (entry: MochiEntry, engine: MochiBotEngine) => {
  const extras = window.MochiExtras;
  if (!extras || !entry.stage || !mochiPrefs().greeting || prefersReducedMotion()) return;
  if (entry.stage === "hero" || !hasGreetedThisLoad) extras.playGreeting(engine);
  hasGreetedThisLoad = true;
};

// While nobody needs every frame (calm, hidden, Workspaces not in front or Modo lite), the next pass waits on a timer
// instead of asking for frames: an idle requestAnimationFrame keeps the whole page producing 60 frames a second.
const scheduleNext = (needsEveryFrame: boolean, waitMs: number) => {
  if (!entries.size) return;
  if (needsEveryFrame) frameId = requestAnimationFrame(paint);
  else
    timerId = window.setTimeout(() => {
      timerId = 0;
      frameId = requestAnimationFrame(paint);
    }, waitMs);
};

const paint = (time: number) => {
  frameId = 0;
  const library = window.MochiEngine;
  const extras = window.MochiExtras;
  // Away: another window in front, or hidden.
  const isAway = document.visibilityState !== "visible" || !document.hasFocus();
  // Lite or away, Mochi is drawn about once a second, so nothing asks for the frames in between.
  const isSlow = isAway || isLiteMode();
  let needsEveryFrame = false;
  if (library) {
    for (const entry of entries) {
      if (!entry.isVisible) continue;
      const isNew = !entry.engine;
      const engine = (entry.engine ??= new library.BotEngine());
      const isCalm = isAway || (MOCHI_CALM_STATES.includes(baseStateOf(library, entry.state)) && entry.appliedState === entry.state && !entry.danceUntil && !(extras?.isBusy(engine) ?? false));
      if (!isCalm && !isSlow) needsEveryFrame = true;
      // Sleeping or idle Mochis are drawn at ~20 fps; active ones (and any accessory, dance or greeting moving) every frame.
      if (isCalm && time - entry.drawnAt < MOCHI_CALM_FRAME_MS) continue;
      // Lite mode, or Workspaces away: about once a second, enough for the state to read right.
      if (isSlow && entry.drawnAt && time - entry.drawnAt < MOCHI_LITE_FRAME_MS) continue;
      applyChanges(library, entry, engine, time);
      if (isNew) greetOnStart(entry, engine);
      const stepSeconds = entry.drawnAt ? Math.min(MOCHI_MAX_STEP_SECONDS, (time - entry.drawnAt) / 1000) : 0;
      entry.drawnAt = time;
      if (extras) extras.update(engine, stepSeconds);
      else engine.update(stepSeconds);
      const context = entry.canvas.getContext("2d");
      if (!context) continue;
      context.clearRect(0, 0, entry.canvas.width, entry.canvas.height);
      if (extras) extras.draw(context, engine, entry.canvas.width, entry.canvas.height);
      else engine.draw(context, entry.canvas.width, entry.canvas.height);
    }
  }
  scheduleNext(needsEveryFrame, isSlow ? MOCHI_LITE_FRAME_MS : MOCHI_CALM_FRAME_MS);
};

export const registerMochi = (entry: MochiEntry) => {
  entries.add(entry);
  entryByCanvas.set(entry.canvas, entry);
  visibilityObserver.observe(entry.canvas);
  if (timerId) {
    // A new Mochi draws right away instead of waiting for the calm timer.
    window.clearTimeout(timerId);
    timerId = 0;
  }
  if (!frameId) frameId = requestAnimationFrame(paint);
  return () => {
    entries.delete(entry);
    visibilityObserver.unobserve(entry.canvas);
  };
};

// A file was attached in the composer: the island's and the thread's Mochi swallow it (playUpload).
export const playMochiUpload = () => {
  const extras = window.MochiExtras;
  if (!extras || !mochiPrefs().upload || prefersReducedMotion()) return;
  for (const entry of entries) if (entry.stage && entry.isVisible && entry.engine && entry.canvas.isConnected) extras.playUpload(entry.engine);
};
