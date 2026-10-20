import type { StreamClock } from "../thread-types";

interface FrozenAnswer {
  source: string;
  /** Words (or letters) in source, numbered as wrapLiveWords does. */
  words: number;
  /** HTML of the whole source, for an element that has none of it yet. */
  html: string;
  /** Checklists in source: the next ones keep counting from here (data-checklist). */
  checklists: number;
}

/** A block between two safe breaks, rendered once; words and checklists count from the start of the answer. */
interface FreezePiece {
  end: number;
  html: string;
  words: number;
  checklists: number;
}

interface FreezeQueue {
  /** The text up to the last piece's end. */
  source: string;
  pieces: FreezePiece[];
}

// Animation bookkeeping that must survive re-renders but never triggers one: kept outside React state on purpose.
export const streamClocks = new Map<string, StreamClock>();
// When the final text replaces the live one it keeps the same clock until its last word has settled. Keyed by text item id.
export const finishingClocks = new Map<string, StreamClock>();
export const liveFreeze = new Map<string, FrozenAnswer>();
// The finished blocks waiting for their words to settle, each rendered and counted once.
export const freezeCandidates = new Map<string, FreezeQueue>();
// Only items the user hasn't seen yet animate in.
export const shownItemIds = new Set<string>();

export const clockFor = (runId: string) => {
  const existing = streamClocks.get(runId);
  if (existing) return existing;
  const clock: StreamClock = { born: [], last: 0 };
  streamClocks.set(runId, clock);
  return clock;
};

export const forgetRunStream = (runId: string) => {
  streamClocks.delete(runId);
  liveFreeze.delete(runId);
  freezeCandidates.delete(runId);
};
