interface FrameClock {
  request: (callback: (now: number) => void) => number;
  cancel: (handle: number) => void;
  now: () => number;
}

const browserClock: FrameClock = {
  request: (callback) => requestAnimationFrame(callback),
  cancel: (handle) => cancelAnimationFrame(handle),
  now: () => performance.now(),
};

// Runs `flush` on an animation frame, at most once per `minIntervalMs`: whatever arrives in between waits for the next
// one. flushNow lands it right away (for something that must not wait) and the next scheduled flush counts from there.
export const createFrameBatcher = (flush: () => void, minIntervalMs: number, clock: FrameClock = browserClock) => {
  let frame = 0;
  let lastFlushAt = -Infinity;
  const run = (at: number) => {
    if (frame) clock.cancel(frame);
    frame = 0;
    lastFlushAt = at;
    flush();
  };
  const onFrame = (now: number) => {
    frame = 0;
    if (now - lastFlushAt < minIntervalMs) {
      frame = clock.request(onFrame);
      return;
    }
    run(now);
  };
  return {
    schedule: () => {
      if (!frame) frame = clock.request(onFrame);
    },
    flushNow: () => run(clock.now()),
    cancel: () => {
      if (frame) clock.cancel(frame);
      frame = 0;
    },
  };
};
