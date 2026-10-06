import { MINUTE_MS } from "../thread-constants";

const MINUTES_PER_HOUR = 60;
const HOURS_PER_DAY = 24;

export const formatAgo = (timestamp: number | null) => {
  if (!timestamp) return "sin sesiones";
  const minutes = Math.round((Date.now() - timestamp) / MINUTE_MS);
  if (minutes < MINUTES_PER_HOUR) return `hace ${Math.max(1, minutes)} min`;
  const hours = Math.round(minutes / MINUTES_PER_HOUR);
  if (hours < HOURS_PER_DAY) return `hace ${hours} h`;
  const days = Math.round(hours / HOURS_PER_DAY);
  return days === 1 ? "ayer" : `hace ${days} días`;
};
