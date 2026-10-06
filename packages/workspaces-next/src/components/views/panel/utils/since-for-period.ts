import { DAY_MS } from "../panel-constants";

// "Hoy" starts at midnight; the longer periods count back whole days from now.
export const sinceForPeriod = (periodDays: number) => (periodDays === 1 ? new Date().setHours(0, 0, 0, 0) : Date.now() - periodDays * DAY_MS);
