import { TOKENS_PER_MILLION, TOKENS_PER_THOUSAND } from "../composer-constants";

export const compactTokens = (value: number) =>
  value >= TOKENS_PER_MILLION ? `${(value / TOKENS_PER_MILLION).toFixed(1)}M` : value >= TOKENS_PER_THOUSAND ? `${Math.round(value / TOKENS_PER_THOUSAND)}K` : String(value);
