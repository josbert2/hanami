import { STATE_PALETTES } from "../states-constants";
import { accentHex } from "./accent-hex";

export const paletteColor = (paletteId: string, key: string) => {
  const color = (STATE_PALETTES.find((palette) => palette.id === paletteId) ?? STATE_PALETTES[0])?.colors[key] ?? "";
  return color === "accent" ? accentHex() : color;
};
