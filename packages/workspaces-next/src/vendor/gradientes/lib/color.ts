// @ts-nocheck
// Conversión sRGB <-> OKLab y utilidades de paleta.

export type RGB = [number, number, number]; // 0..1
export type Lab = [number, number, number];

export function hexToRgb(hex: string): RGB {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

export function rgbToHex([r, g, b]: RGB): string {
  const c = (v: number) => Math.round(Math.min(1, Math.max(0, v)) * 255).toString(16).padStart(2, '0');
  return `#${c(r)}${c(g)}${c(b)}`.toUpperCase();
}

const toLinear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const toGamma = (c: number) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);

export function rgbToOklab([r, g, b]: RGB): Lab {
  const lr = toLinear(r), lg = toLinear(g), lb = toLinear(b);
  const l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb);
  const m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb);
  const s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

export function oklabToRgb([L, a, b]: Lab): RGB {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    toGamma(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
    toGamma(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
    toGamma(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s),
  ];
}

export const hexToOklab = (hex: string) => rgbToOklab(hexToRgb(hex));

export function luminance(hex: string) {
  const [r, g, b] = hexToRgb(hex).map(toLinear);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Posiciones (0..1) de cada color: el centro de su banda según los cortes `stops`. */
export function stopPositions(n: number, stops?: number[]): number[] {
  const cuts = stops && stops.length === n - 1 ? stops : evenStops(n);
  const edges = [0, ...cuts, 1];
  return Array.from({ length: n }, (_, i) => (edges[i] + edges[i + 1]) / 2);
}

/** Ancho relativo de cada banda (1 = reparto parejo). */
export function stopWeights(n: number, stops?: number[]): number[] {
  const cuts = stops && stops.length === n - 1 ? stops : evenStops(n);
  const edges = [0, ...cuts, 1];
  return Array.from({ length: n }, (_, i) => (edges[i + 1] - edges[i]) * n);
}

export const evenStops = (n: number) => Array.from({ length: Math.max(0, n - 1) }, (_, i) => (i + 1) / n);

/** Interpola los colores en OKLab y devuelve una tabla RGB de `size` entradas (bytes 0..255). */
export function paletteLut(colors: string[], size = 256, stops?: number[]): Uint8Array {
  const labs = colors.map(hexToOklab);
  const pos = stops ? stopPositions(colors.length, stops) : colors.map((_, i) => (colors.length === 1 ? 0 : i / (colors.length - 1)));
  const out = new Uint8Array(size * 3);
  for (let i = 0; i < size; i++) {
    const t = i / (size - 1);
    let k = 0;
    while (k < pos.length - 2 && t > pos[k + 1]) k++;
    const a = labs[k], b = labs[Math.min(labs.length - 1, k + 1)];
    const span = pos[Math.min(pos.length - 1, k + 1)] - pos[k];
    const f = span > 0 ? Math.min(1, Math.max(0, (t - pos[k]) / span)) : 0;
    const rgb = oklabToRgb([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f]);
    for (let c = 0; c < 3; c++) out[i * 3 + c] = Math.round(Math.min(1, Math.max(0, rgb[c])) * 255);
  }
  return out;
}

export function sortByLuminance(colors: string[]) {
  return [...colors].sort((a, b) => luminance(a) - luminance(b));
}

/** Toma 4 colores (oscuro→claro), repitiendo si hay menos. */
export function fourTones(colors: string[]): RGB[] {
  const s = sortByLuminance(colors);
  const pick = (f: number) => hexToRgb(s[Math.round(f * (s.length - 1))]);
  return [pick(0), pick(1 / 3), pick(2 / 3), pick(1)];
}
