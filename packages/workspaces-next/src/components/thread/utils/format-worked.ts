import { SECOND_MS } from "../thread-constants";

const SECONDS_PER_MINUTE = 60;
const MINUTES_PER_HOUR = 60;

export const formatWorked = (milliseconds: number) => {
  const seconds = Math.max(1, Math.round(milliseconds / SECOND_MS));
  if (seconds < SECONDS_PER_MINUTE) return `${seconds} s`;
  const minutes = Math.floor(seconds / SECONDS_PER_MINUTE);
  return minutes < MINUTES_PER_HOUR ? `${minutes} m ${seconds % SECONDS_PER_MINUTE} s` : `${Math.floor(minutes / MINUTES_PER_HOUR)} h ${minutes % MINUTES_PER_HOUR} m`;
};
