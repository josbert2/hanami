import { SECOND_MS } from "../thread-constants";

const SECONDS_PER_MINUTE = 60;

// Tenths under a minute ("3.4s"), then "1m 12.0s".
export const formatElapsed = (milliseconds: number) => {
  const seconds = Math.max(0, milliseconds) / SECOND_MS;
  return seconds < SECONDS_PER_MINUTE ? `${seconds.toFixed(1)}s` : `${Math.floor(seconds / SECONDS_PER_MINUTE)}m ${(seconds % SECONDS_PER_MINUTE).toFixed(1)}s`;
};
