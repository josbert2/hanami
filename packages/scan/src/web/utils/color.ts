export interface Rgba {
  red: number;
  green: number;
  blue: number;
  alpha: number;
}

export interface Hsva {
  hue: number;
  saturation: number;
  value: number;
  alpha: number;
}

export type ColorFormat = "HEXA" | "RGBA" | "HSLA";

let normalizingContext: CanvasRenderingContext2D | null = null;

const getNormalizingContext = () => {
  normalizingContext ??= document.createElement("canvas").getContext("2d");
  return normalizingContext;
};

const roundTo = (value: number, digits: number) => Math.round(value * 10 ** digits) / 10 ** digits;

export const parseColor = (value: string): Rgba | null => {
  const context = getNormalizingContext();
  if (!context || !value.trim()) return null;
  context.fillStyle = "#010203";
  context.fillStyle = value.trim();
  const normalized = context.fillStyle;
  if (normalized === "#010203" && value.trim().toLowerCase() !== "#010203") return null;
  if (normalized.startsWith("#")) {
    return {
      red: Number.parseInt(normalized.slice(1, 3), 16),
      green: Number.parseInt(normalized.slice(3, 5), 16),
      blue: Number.parseInt(normalized.slice(5, 7), 16),
      alpha: 1,
    };
  }
  // Recent Chrome keeps oklch()/color() as-is in fillStyle (Tailwind 4 palettes), so paint a pixel to get sRGB channels.
  if (!normalized.startsWith("rgb")) {
    context.clearRect(0, 0, 1, 1);
    context.fillRect(0, 0, 1, 1);
    const [red, green, blue, alphaByte] = context.getImageData(0, 0, 1, 1).data;
    return { red, green, blue, alpha: Math.round((alphaByte / 255) * 100) / 100 };
  }
  const channels = normalized.match(/[\d.]+/g)?.map(Number) ?? [];
  return {
    red: channels[0] ?? 0,
    green: channels[1] ?? 0,
    blue: channels[2] ?? 0,
    alpha: channels[3] ?? 1,
  };
};

export const rgbaToHsva = ({ red, green, blue, alpha }: Rgba): Hsva => {
  const redRatio = red / 255;
  const greenRatio = green / 255;
  const blueRatio = blue / 255;
  const maxChannel = Math.max(redRatio, greenRatio, blueRatio);
  const minChannel = Math.min(redRatio, greenRatio, blueRatio);
  const delta = maxChannel - minChannel;
  let hue = 0;
  if (delta) {
    if (maxChannel === redRatio) hue = ((greenRatio - blueRatio) / delta) % 6;
    else if (maxChannel === greenRatio) hue = (blueRatio - redRatio) / delta + 2;
    else hue = (redRatio - greenRatio) / delta + 4;
  }
  return {
    hue: (hue * 60 + 360) % 360,
    saturation: maxChannel ? delta / maxChannel : 0,
    value: maxChannel,
    alpha,
  };
};

export const hsvaToRgba = ({ hue, saturation, value, alpha }: Hsva): Rgba => {
  const chroma = value * saturation;
  const secondary = chroma * (1 - Math.abs(((hue / 60) % 2) - 1));
  const match = value - chroma;
  const sector = Math.floor(hue / 60) % 6;
  const [redPart, greenPart, bluePart] = [
    [chroma, secondary, 0],
    [secondary, chroma, 0],
    [0, chroma, secondary],
    [0, secondary, chroma],
    [secondary, 0, chroma],
    [chroma, 0, secondary],
  ][sector];
  return {
    red: Math.round((redPart + match) * 255),
    green: Math.round((greenPart + match) * 255),
    blue: Math.round((bluePart + match) * 255),
    alpha,
  };
};

const toHexChannel = (channel: number) => Math.round(channel).toString(16).padStart(2, "0");

export const formatColor = (rgba: Rgba, colorFormat: ColorFormat) => {
  const alpha = roundTo(rgba.alpha, 2);
  if (colorFormat === "HEXA") {
    const alphaHex = alpha < 1 ? toHexChannel(alpha * 255) : "";
    return `#${toHexChannel(rgba.red)}${toHexChannel(rgba.green)}${toHexChannel(rgba.blue)}${alphaHex}`;
  }
  if (colorFormat === "RGBA") return `rgba(${rgba.red}, ${rgba.green}, ${rgba.blue}, ${alpha})`;
  const redRatio = rgba.red / 255;
  const greenRatio = rgba.green / 255;
  const blueRatio = rgba.blue / 255;
  const maxChannel = Math.max(redRatio, greenRatio, blueRatio);
  const minChannel = Math.min(redRatio, greenRatio, blueRatio);
  const lightness = (maxChannel + minChannel) / 2;
  const delta = maxChannel - minChannel;
  const saturation = delta ? delta / (1 - Math.abs(2 * lightness - 1)) : 0;
  const { hue } = rgbaToHsva(rgba);
  return `hsla(${Math.round(hue)}, ${Math.round(saturation * 100)}%, ${Math.round(lightness * 100)}%, ${alpha})`;
};

export const rgbToHex = (color: string) => {
  const rgba = parseColor(color);
  if (!rgba) return "#000000";
  return `#${[rgba.red, rgba.green, rgba.blue].map((channel) => toHexChannel(Math.round(channel))).join("")}`;
};
