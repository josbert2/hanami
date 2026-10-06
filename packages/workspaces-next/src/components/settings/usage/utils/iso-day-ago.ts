import { DAY_MS, ISO_DAY_LENGTH } from "../usage-constants";

export const isoDayAgo = (days: number) => new Date(Date.now() - days * DAY_MS).toISOString().slice(0, ISO_DAY_LENGTH);
