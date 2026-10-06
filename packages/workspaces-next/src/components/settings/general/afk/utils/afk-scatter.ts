import { SCATTER_INDEX_SHIFT_Y, SCATTER_MODULUS_X, SCATTER_MODULUS_Y, SCATTER_MULTIPLIER_X, SCATTER_MULTIPLIER_Y, SCATTER_OFFSET_X, SCATTER_OFFSET_Y } from "../afk-constants";

export interface ScatterPoint {
  x: number;
  y: number;
  index: number;
}

export const afkScatter = (count: number, seed: number): ScatterPoint[] =>
  Array.from({ length: count }, (_, index) => ({
    x: (((index + 1) * seed * SCATTER_MULTIPLIER_X + SCATTER_OFFSET_X) % SCATTER_MODULUS_X) / SCATTER_MODULUS_X,
    y: (((index + SCATTER_INDEX_SHIFT_Y) * seed * SCATTER_MULTIPLIER_Y + SCATTER_OFFSET_Y) % SCATTER_MODULUS_Y) / SCATTER_MODULUS_Y,
    index,
  }));
