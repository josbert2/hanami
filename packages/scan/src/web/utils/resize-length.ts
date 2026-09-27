const CSS_NUMBER_PATTERN = /^(-?\d*\.?\d+)([a-z%]*)$/i;

const roundLength = (value: number) => Math.round(value * 100) / 100;

export const resizeLength = (startValue: string, startPixels: number, nextPixels: number) => {
  const match = startValue.trim().match(CSS_NUMBER_PATTERN);
  const startNumber = match ? Number.parseFloat(match[1]) : 0;
  const unit = match?.[2] ?? "";
  const canKeepUnit =
    match !== null && unit !== "" && unit !== "px" && startNumber !== 0 && startPixels !== 0;
  if (!canKeepUnit) return `${roundLength(nextPixels)}px`;
  const pixelsPerUnit = startPixels / startNumber;
  return `${roundLength(nextPixels / pixelsPerUnit)}${unit}`;
};
