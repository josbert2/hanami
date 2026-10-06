import { MILLION, THOUSAND } from "../usage-constants";

export const formatTokens = (count: number) => (count >= MILLION ? `${(count / MILLION).toFixed(1)} M` : count >= THOUSAND ? `${Math.round(count / THOUSAND)} k` : String(count));
