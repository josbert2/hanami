import { HOURS_PER_DAY, MINUTES_PER_HOUR, ONE_MINUTE_MS } from "../composer-constants";

export const relativeTime = (timestamp: number) => {
  const minutes = Math.round((Date.now() - timestamp) / ONE_MINUTE_MS);
  if (minutes < 1) return "ahora";
  if (minutes < MINUTES_PER_HOUR) return `hace ${minutes} min`;
  const hours = Math.round(minutes / MINUTES_PER_HOUR);
  if (hours < HOURS_PER_DAY) return `hace ${hours} h`;
  return `hace ${Math.round(hours / HOURS_PER_DAY)} d`;
};
