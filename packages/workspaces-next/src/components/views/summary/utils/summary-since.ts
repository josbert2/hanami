import type { SummaryPeriod } from "../summary-types";

// "last-seen" is only asked of the server before this visit marks the summary as seen; after that the visit keeps the
// moment it read, or POST /summary/seen would turn "since the last time" into "since a second ago".
export const summarySince = (period: SummaryPeriod, previousSeenAt: number | null) => {
  if (period === "today") return "today";
  if (previousSeenAt === null) return "last-seen";
  return previousSeenAt > 0 ? String(previousSeenAt) : "today";
};
