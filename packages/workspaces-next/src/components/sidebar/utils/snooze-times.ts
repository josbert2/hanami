import { HOUR_MS, SNOOZE_EVENING_CUTOFF_HOUR, SNOOZE_EVENING_HOUR, SNOOZE_MORNING_HOUR, SNOOZE_WEEK_DAYS } from "../sidebar-constants";

export interface SnoozeTime {
  label: string;
  at: number;
}

const atDayHour = (days: number, hour: number) => {
  const date = new Date();
  date.setDate(date.getDate() + days);
  date.setHours(hour, 0, 0, 0);
  return date.getTime();
};

export const snoozeTimes = (): SnoozeTime[] => {
  const now = new Date();
  const daysToMonday = (8 - now.getDay()) % SNOOZE_WEEK_DAYS || SNOOZE_WEEK_DAYS;
  return [
    { label: "1 hora", at: Date.now() + HOUR_MS },
    ...(now.getHours() < SNOOZE_EVENING_CUTOFF_HOUR ? [{ label: "Esta noche, 20:00", at: atDayHour(0, SNOOZE_EVENING_HOUR) }] : []),
    { label: "Mañana, 9:00", at: atDayHour(1, SNOOZE_MORNING_HOUR) },
    ...(daysToMonday > 1 ? [{ label: "El lunes, 9:00", at: atDayHour(daysToMonday, SNOOZE_MORNING_HOUR) }] : []),
    { label: "En una semana", at: atDayHour(SNOOZE_WEEK_DAYS, SNOOZE_MORNING_HOUR) },
  ];
};
