import { hexToUnitRgb } from "./hex-to-unit-rgb";

export const mixWithWhite = (hex: string, amount: number) => {
  const toHex = (channel: number) => Math.round((channel + (1 - channel) * amount) * 255).toString(16).padStart(2, "0");
  return `#${hexToUnitRgb(hex).map(toHex).join("")}`;
};
