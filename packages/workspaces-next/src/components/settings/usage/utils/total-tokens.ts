import type { TokenCounts } from "../usage-types";

export const totalTokens = (entry: TokenCounts) => (entry.input ?? 0) + (entry.output ?? 0) + (entry.cacheRead ?? 0) + (entry.cacheWrite ?? 0);
