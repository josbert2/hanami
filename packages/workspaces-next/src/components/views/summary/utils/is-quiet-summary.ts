import type { DaySummary } from "../summary-types";

export const isQuietSummary = ({ totals }: DaySummary) => !totals.runs && !totals.stopped && !totals.live && !totals.waiting && !totals.commits;
