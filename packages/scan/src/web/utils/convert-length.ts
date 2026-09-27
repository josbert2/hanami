export const LENGTH_UNITS = ["auto", "px", "%", "em", "rem", "vw", "vh", "calc"];
export const SPACING_UNITS = ["px", "%", "em", "rem", "vw", "vh", "calc"];

const VERTICAL_PERCENT_PROPERTIES = new Set([
  "height",
  "min-height",
  "max-height",
  "top",
  "bottom",
]);

const roundLength = (value: number) => Math.round(value * 100) / 100;

const readPixels = (element: Element, property: string) =>
  Number.parseFloat(getComputedStyle(element).getPropertyValue(property)) || 0;

const getUnitSizeInPixels = (element: Element, property: string, unit: string) => {
  const parentElement = element.parentElement ?? document.documentElement;
  if (unit === "%") {
    if (property === "font-size") return readPixels(parentElement, "font-size") / 100;
    const referenceSize = VERTICAL_PERCENT_PROPERTIES.has(property)
      ? parentElement.getBoundingClientRect().height
      : parentElement.getBoundingClientRect().width;
    return referenceSize / 100;
  }
  if (unit === "em")
    return readPixels(property === "font-size" ? parentElement : element, "font-size");
  if (unit === "rem") return readPixels(document.documentElement, "font-size");
  if (unit === "vw") return window.innerWidth / 100;
  if (unit === "vh") return window.innerHeight / 100;
  return 1;
};

export const convertLength = (element: Element, property: string, targetUnit: string) => {
  if (targetUnit === "auto") return "auto";
  const pixels = readPixels(element, property);
  if (targetUnit === "calc") return `calc(${roundLength(pixels)}px)`;
  const unitSize = getUnitSizeInPixels(element, property, targetUnit);
  return `${roundLength(unitSize ? pixels / unitSize : 0)}${targetUnit}`;
};
