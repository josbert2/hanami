import { EVENING_START_HOUR, MORNING_END_HOUR } from "../summary-constants";

export const greeting = (now = new Date()) => {
  const hour = now.getHours();
  if (hour < MORNING_END_HOUR) return "Buenos días";
  return hour < EVENING_START_HOUR ? "Buenas tardes" : "Buenas noches";
};
