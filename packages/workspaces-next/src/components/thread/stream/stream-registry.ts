import type { StreamClock } from "../thread-types";

interface FrozenAnswer {
  source: string;
  words: number;
  html: string;
}

// Animation bookkeeping that must survive re-renders but never triggers one: kept outside React state on purpose.
export const streamClocks = new Map<string, StreamClock>();
// When the final text replaces the live one it keeps the same clock until its last word has settled. Keyed by text item id.
export const finishingClocks = new Map<string, StreamClock>();
export const liveFreeze = new Map<string, FrozenAnswer>();
// The prefix waiting to freeze stays the same for many frames: its HTML and word count are worked out once.
export const freezeCandidates = new Map<string, FrozenAnswer>();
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
