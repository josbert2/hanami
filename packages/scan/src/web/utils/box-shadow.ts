import { createLayerId, splitShadowLayers } from "./text-shadow";

export interface BoxShadowLayer {
  id: number;
  offsetX: string;
  offsetY: string;
  blur: string;
  spread: string;
  color: string;
  isInset: boolean;
  isActive: boolean;
}

const LAYER_TOKEN_PATTERN = /(rgba?\([^)]*\)|hsla?\([^)]*\)|#[0-9a-f]{3,8}|[^\s]+)/gi;
const LENGTH_TOKEN_PATTERN = /^-?\d*\.?\d+[a-z%]*$/i;
const DEFAULT_SHADOW_COLOR = "rgba(0, 0, 0, 0.1)";

const normalizeLength = (token: string | undefined) => {
  if (!token) return "0px";
  return /^-?\d*\.?\d+$/.test(token) ? `${Number.parseFloat(token)}px` : token;
};

export const parseBoxShadow = (boxShadow: string): Array<BoxShadowLayer> => {
  if (!boxShadow || boxShadow === "none") return [];
  return splitShadowLayers(boxShadow).map((rawLayer) => {
    const tokens = rawLayer.match(LAYER_TOKEN_PATTERN) ?? [];
    const lengths = tokens.filter((token) => LENGTH_TOKEN_PATTERN.test(token));
    const color =
      tokens.find((token) => token.toLowerCase() !== "inset" && !LENGTH_TOKEN_PATTERN.test(token)) ??
      DEFAULT_SHADOW_COLOR;
    return {
      id: createLayerId(),
      offsetX: normalizeLength(lengths[0]),
      offsetY: normalizeLength(lengths[1]),
      blur: normalizeLength(lengths[2]),
      spread: normalizeLength(lengths[3]),
      color,
      isInset: tokens.some((token) => token.toLowerCase() === "inset"),
      isActive: true,
    };
  });
};

export const formatBoxShadowLayer = (layer: BoxShadowLayer) =>
  `${layer.isInset ? "inset " : ""}${layer.offsetX} ${layer.offsetY} ${layer.blur} ${layer.spread} ${layer.color}`;

export const serializeBoxShadow = (layers: Array<BoxShadowLayer>) => {
  const activeLayers = layers.filter((layer) => layer.isActive);
  return activeLayers.length ? activeLayers.map(formatBoxShadowLayer).join(", ") : "none";
};

export const createBoxShadowLayer = (): BoxShadowLayer => ({
  id: createLayerId(),
  offsetX: "0px",
  offsetY: "10px",
  blur: "15px",
  spread: "-3px",
  color: DEFAULT_SHADOW_COLOR,
  isInset: false,
  isActive: true,
});
