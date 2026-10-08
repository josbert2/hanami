// Colour maths for the editor: how legible text is on each colour, and the noise and blur the "Acabado" adds.
const channel = (value: number) => {
  const linear = value / 255;
  return linear <= 0.03928 ? linear / 12.92 : ((linear + 0.055) / 1.055) ** 2.4;
};

export const rgbOf = (hex: string): [number, number, number] => {
  const clean = hex.replace("#", "");
  const full = clean.length === 3 ? [...clean].map((digit) => digit + digit).join("") : clean.padEnd(6, "0");
  return [0, 2, 4].map((offset) => Number.parseInt(full.slice(offset, offset + 2), 16) || 0) as [number, number, number];
};

export const luminanceOf = ([red, green, blue]: [number, number, number]) => 0.2126 * channel(red) + 0.7152 * channel(green) + 0.0722 * channel(blue);

const ratio = (first: number, second: number) => (Math.max(first, second) + 0.05) / (Math.min(first, second) + 0.05);

// The text colour (black or white) that reads best on this background, and how well.
export const bestInkOn = (rgb: [number, number, number]) => {
  const luminance = luminanceOf(rgb);
  const onWhite = ratio(luminance, 1);
  const onBlack = ratio(luminance, 0);
  return onWhite >= onBlack ? { ink: "#ffffff", contrast: onWhite } : { ink: "#000000", contrast: onBlack };
};

export const ratingOf = (contrast: number) => (contrast >= 7 ? "AAA" : contrast >= 4.5 ? "AA" : contrast >= 3 ? "AA grande" : "Bajo");

export const isHex = (value: string) => /^#[0-9a-f]{6}$/i.test(value);

// Film grain at `amount` (0–100) on top of what the canvas already has: zero-mean noise, so it doesn't lighten.
export const addGrain = (context: CanvasRenderingContext2D, width: number, height: number, amount: number) => {
  if (amount <= 0) return;
  const image = context.getImageData(0, 0, width, height);
  const strength = (amount / 100) * 64;
  for (let index = 0; index < image.data.length; index += 4) {
    const noise = (Math.random() - 0.5) * strength;
    image.data[index] = (image.data[index] ?? 0) + noise;
    image.data[index + 1] = (image.data[index + 1] ?? 0) + noise;
    image.data[index + 2] = (image.data[index + 2] ?? 0) + noise;
  }
  context.putImageData(image, 0, 0);
};

// The SVG noise the preview lays over the canvas for the same grain (cheaper than repainting it every frame).
export const GRAIN_TEXTURE = `url("data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="180" height="180"><filter id="n"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 0.5 0 0 0 0 0.5 0 0 0 0 0.5 0 0 0 1.6 -0.3"/></filter><rect width="100%" height="100%" filter="url(#n)"/></svg>')}")`;
