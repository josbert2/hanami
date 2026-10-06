import type { UsageDay, UsageTotals } from "../usage-types";
import { totalTokens } from "./total-tokens";

export const sumDays = (days: UsageDay[]): UsageTotals => days.reduce((total, day) => ({ output: total.output + day.output, all: total.all + totalTokens(day) }), { output: 0, all: 0 });
