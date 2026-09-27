export interface TextShadowLayer {
  id: number;
  offsetX: string;
  offsetY: string;
  blur: string;
  color: string;
  isHidden: boolean;
}

const LAYER_TOKEN_PATTERN = /(rgba?\([^)]*\)|hsla?\([^)]*\)|#[0-9a-f]{3,8}|[^\s]+)/gi;
const LENGTH_TOKEN_PATTERN = /^-?\d*\.?\d+[a-z%]*$/i;

let nextLayerId = 1;

export const createLayerId = () => nextLayerId++;

export const splitShadowLayers = (value: string) => {
  const parts: Array<string> = [];
  let current = "";
  let parenDepth = 0;
  for (const character of value) {
    if (character === "(") parenDepth++;
    if (character === ")") parenDepth--;
    if (character === "," && parenDepth === 0) {
      parts.push(current.trim());
      current = "";
      continue;
    }
    current += character;
  }
  if (current.trim()) parts.push(current.trim());
  return parts;
};

const normalizeLength = (token: string | undefined) => {
  if (!token) return "0px";
  return /^-?\d*\.?\d+$/.test(token) ? `${Number.parseFloat(token)}px` : token;
};

export const parseTextShadow = (textShadow: string): Array<TextShadowLayer> => {
  if (!textShadow || textShadow === "none") return [];
  return splitShadowLayers(textShadow).map((rawLayer) => {
    const tokens = rawLayer.match(LAYER_TOKEN_PATTERN) ?? [];
    const lengths = tokens.filter((token) => LENGTH_TOKEN_PATTERN.test(token));
    const color = tokens.find((token) => !LENGTH_TOKEN_PATTERN.test(token)) ?? "currentcolor";
    return {
      id: createLayerId(),
      offsetX: normalizeLength(lengths[0]),
      offsetY: normalizeLength(lengths[1]),
      blur: normalizeLength(lengths[2]),
      color,
      isHidden: false,
    };
  });
};

export const formatTextShadowLayer = (layer: TextShadowLayer) =>
  `${layer.offsetX} ${layer.offsetY} ${layer.blur} ${layer.color}`;

export const serializeTextShadow = (layers: Array<TextShadowLayer>) => {
  const visibleLayers = layers.filter((layer) => !layer.isHidden);
  return visibleLayers.length ? visibleLayers.map(formatTextShadowLayer).join(", ") : "none";
};
