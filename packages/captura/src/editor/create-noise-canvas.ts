import { NOISE_TILE_PX } from "@/constants";

const LCG_MULTIPLIER = 1664525;
const LCG_INCREMENT = 1013904223;
const LCG_MODULUS = 2 ** 32;

export const createNoiseCanvas = () => {
  const canvas = document.createElement("canvas");
  canvas.width = NOISE_TILE_PX;
  canvas.height = NOISE_TILE_PX;
  const context = canvas.getContext("2d");
  if (!context) return canvas;
  const pixels = context.createImageData(NOISE_TILE_PX, NOISE_TILE_PX);
  let seed = 7;
  for (let byteIndex = 0; byteIndex < pixels.data.length; byteIndex += 4) {
    seed = (seed * LCG_MULTIPLIER + LCG_INCREMENT) % LCG_MODULUS;
    const shade = seed >>> 24;
    pixels.data[byteIndex] = shade;
    pixels.data[byteIndex + 1] = shade;
    pixels.data[byteIndex + 2] = shade;
    pixels.data[byteIndex + 3] = 255;
  }
  context.putImageData(pixels, 0, 0);
  return canvas;
};
