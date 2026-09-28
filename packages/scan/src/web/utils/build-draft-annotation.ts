import { type AgentationAnnotation } from "./agentation-server";
import { buildMegaContext, getComponentChain } from "./build-mega-context";
import { describeElement } from "./describe-element";
import { MEGA_CONTEXT_ATTRIBUTE, PAGE_EDITS_ATTRIBUTE } from "./enrich-annotation";
import { formatEditsAsChangeList } from "./format-style-edits";
import { getStyleEditsWithin } from "./style-edits";

const ELEMENT_TEXT_MAX_CHARS = 36;
const NEARBY_TEXT_MAX_CHARS = 100;
const MAX_ELEMENT_PATH_DEPTH = 4;
const MAX_NEARBY_ELEMENTS = 4;
const FORENSIC_STYLE_PROPERTIES = [
  "color",
  "background-color",
  "font-size",
  "font-weight",
  "font-family",
  "line-height",
  "display",
  "position",
  "padding",
  "margin",
  "border-radius",
];

const readElementText = (element: Element) =>
  (element.textContent ?? "").replace(/\s+/g, " ").trim();

const describeForAgentation = (element: Element) => {
  const elementText = readElementText(element);
  return elementText
    ? `${element.tagName.toLowerCase()} "${elementText.slice(0, ELEMENT_TEXT_MAX_CHARS)}"`
    : describeElement(element);
};

const buildElementPath = (element: Element) => {
  const pathParts: Array<string> = [];
  let currentElement: Element | null = element;
  while (
    currentElement &&
    currentElement !== document.body &&
    pathParts.length < MAX_ELEMENT_PATH_DEPTH
  ) {
    if (currentElement.id) {
      pathParts.unshift(`#${currentElement.id}`);
      break;
    }
    const firstClassName = currentElement.classList[0];
    pathParts.unshift(firstClassName ? `.${firstClassName}` : currentElement.tagName.toLowerCase());
    currentElement = currentElement.parentElement;
  }
  return pathParts.join(" > ");
};

const buildFullPath = (element: Element) => {
  const pathParts: Array<string> = [];
  for (
    let currentElement: Element | null = element;
    currentElement;
    currentElement = currentElement.parentElement
  ) {
    if (currentElement === document.documentElement) break;
    pathParts.unshift(describeElement(currentElement));
  }
  return pathParts.join(" > ");
};

const readComputedStyles = (element: Element) => {
  const computedStyle = getComputedStyle(element);
  return FORENSIC_STYLE_PROPERTIES.map(
    (propertyName) => `${propertyName}: ${computedStyle.getPropertyValue(propertyName)}`,
  ).join("; ");
};

const readNearbyElements = (element: Element) =>
  Array.from(element.parentElement?.children ?? [])
    .filter((siblingElement) => siblingElement !== element)
    .slice(0, MAX_NEARBY_ELEMENTS)
    .map(describeElement)
    .join(", ");

const readAccessibility = (element: Element) =>
  [
    element.getAttribute("role") && `role="${element.getAttribute("role")}"`,
    element.getAttribute("aria-label") && `aria-label="${element.getAttribute("aria-label")}"`,
    element instanceof HTMLElement && element.tabIndex >= 0 && "focusable",
  ]
    .filter(Boolean)
    .join(", ");

export const buildDraftAnnotation = (element: Element, comment: string): AgentationAnnotation => {
  const rect = element.getBoundingClientRect();
  const { componentNames } = getComponentChain(element);
  const styleEdits = getStyleEditsWithin(element);
  return {
    id: "borrador",
    url: window.location.href,
    comment,
    element: describeForAgentation(element),
    elementPath: buildElementPath(element),
    fullPath: buildFullPath(element),
    cssClasses: Array.from(element.classList).join(" ") || null,
    boundingBox: { x: rect.x, y: rect.y + window.scrollY, width: rect.width, height: rect.height },
    x: ((rect.x + rect.width / 2) / window.innerWidth) * 100,
    y: rect.y + window.scrollY + rect.height / 2,
    nearbyText: readElementText(element).slice(0, NEARBY_TEXT_MAX_CHARS) || null,
    nearbyElements: readNearbyElements(element) || null,
    computedStyles: readComputedStyles(element),
    accessibility: readAccessibility(element) || null,
    reactComponents: componentNames.length
      ? [...componentNames]
          .reverse()
          .map((componentName) => `<${componentName}>`)
          .join(" ")
      : null,
    attributes: {
      [MEGA_CONTEXT_ATTRIBUTE]: buildMegaContext(element),
      ...(styleEdits.length ? { [PAGE_EDITS_ATTRIBUTE]: formatEditsAsChangeList(styleEdits) } : {}),
    },
  };
};
