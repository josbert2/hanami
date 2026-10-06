import { TEN_THOUSAND, THOUSAND } from "../knowledge-constants";

export const compactTokens = (value: number) => (value >= THOUSAND ? `${(value / THOUSAND).toFixed(value >= TEN_THOUSAND ? 0 : 1)}K` : String(value));
