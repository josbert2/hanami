import { MINUTE_MS } from "../thread-constants";

const MINUTES_PER_HOUR = 60;
const HOURS_PER_DAY = 24;

export const formatGap = (milliseconds: number) => {
  const minutes = Math.round(milliseconds / MINUTE_MS);
  if (minutes < MINUTES_PER_HOUR) return `${minutes} min`;
  const hours = Math.round(minutes / MINUTES_PER_HOUR);
  if (hours < HOURS_PER_DAY) return `${hours} h`;
  const days = Math.round(hours / HOURS_PER_DAY);
  return `${days} ${days === 1 ? "día" : "días"}`;
};
