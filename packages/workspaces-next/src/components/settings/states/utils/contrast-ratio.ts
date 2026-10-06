import { hexToUnitRgb } from "@/utils/hex-to-unit-rgb";

const LINEAR_THRESHOLD = 0.03928;
const LINEAR_DIVISOR = 12.92;
const GAMMA_OFFSET = 0.055;
const GAMMA_DIVISOR = 1.055;
const GAMMA = 2.4;
const CHANNEL_WEIGHTS = [0.2126, 0.7152, 0.0722];
const FLARE = 0.05;

const luminance = (hex: string) =>
  hexToUnitRgb(hex)
    .map((channel) => (channel <= LINEAR_THRESHOLD ? channel / LINEAR_DIVISOR : ((channel + GAMMA_OFFSET) / GAMMA_DIVISOR) ** GAMMA))
    .reduce((sum, channel, index) => sum + channel * (CHANNEL_WEIGHTS[index] ?? 0), 0);

// WCAG contrast, for the warnings under 3:1.
export const contrastRatio = (first: string, second: string) => {
  const [high = 0, low = 0] = [luminance(first), luminance(second)].sort((a, b) => b - a);
  return (high + FLARE) / (low + FLARE);
};
