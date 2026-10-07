import { SEED_MAX, SEED_THRESHOLD, SLIDER_MIN_MAX, SLIDER_RANGE_FACTOR, SLIDER_STEPS } from "../backgrounds-constants";

// Shaders don't declare ranges: a range around the captured value (big values are seeds, so 0..1000 in whole steps).
export const sliderRange = (value: number) => {
  if (Math.abs(value) >= SEED_THRESHOLD) return { min: 0, max: SEED_MAX, step: 1 };
  const max = Math.max(SLIDER_MIN_MAX, Math.abs(value) * SLIDER_RANGE_FACTOR);
  return { min: value < 0 ? -max : 0, max, step: max / SLIDER_STEPS };
};
