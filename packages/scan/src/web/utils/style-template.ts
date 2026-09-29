import { signal } from "@preact/signals";
import { STYLE_TEMPLATE_STORAGE_KEY } from "~web/constants";
import { createAnnotation, DELIVERY_MODE_ATTRIBUTE } from "./agentation-server";
import { playEventSound } from "./agentation-sounds";
import { describeElement } from "./describe-element";
import { getElementContext } from "./format-style-edits";
import { readLocalStorage, saveLocalStorage } from "./helpers";
import { applyStyleEdit } from "./style-edits";

export interface StyleTemplate {
  sourceLabel: string;
  sourceTag: string;
  sourceComponent: string | null;
  declarations: Array<[string, string]>;
}

// The look of a component, not its layout: nothing here moves or resizes the target.
const TEMPLATE_PROPERTIES = [
  "background-color",
  "background-image",
  "color",
  "border-top-width",
  "border-right-width",
  "border-bottom-width",
  "border-left-width",
  "border-top-style",
  "border-right-style",
  "border-bottom-style",
  "border-left-style",
  "border-top-color",
  "border-right-color",
  "border-bottom-color",
  "border-left-color",
  "border-top-left-radius",
  "border-top-right-radius",
  "border-bottom-right-radius",
  "border-bottom-left-radius",
  "box-shadow",
  "padding-top",
  "padding-right",
  "padding-bottom",
  "padding-left",
  "font-family",
  "font-size",
  "font-weight",
  "line-height",
  "letter-spacing",
  "text-transform",
  "outline-style",
  "outline-color",
  "outline-width",
];

export const signalStyleTemplate = /* @__PURE__ */ signal<StyleTemplate | null>(
  readLocalStorage<StyleTemplate>(STYLE_TEMPLATE_STORAGE_KEY),
);

export const copyStyleTemplate = (element: Element) => {
  const computedStyle = getComputedStyle(element);
  const template: StyleTemplate = {
    sourceLabel: describeElement(element),
    sourceTag: element.tagName.toLowerCase(),
    sourceComponent: getElementContext(element).componentName ?? null,
    declarations: TEMPLATE_PROPERTIES.map((property) => [property, computedStyle.getPropertyValue(property)]),
  };
  signalStyleTemplate.value = template;
  saveLocalStorage(STYLE_TEMPLATE_STORAGE_KEY, template);
  return template;
};

export const clearStyleTemplate = () => {
  signalStyleTemplate.value = null;
  saveLocalStorage(STYLE_TEMPLATE_STORAGE_KEY, null);
};

export const applyStyleTemplate = (template: StyleTemplate, element: HTMLElement) => {
  for (const [property, value] of template.declarations) applyStyleEdit(element, property, value);
};

// Same tag and, when there is one, the same React component: "every button like this one".
export const findSimilarElements = (element: Element) => {
  const componentName = getElementContext(element).componentName;
  return Array.from(document.querySelectorAll(element.tagName)).filter(
    (candidate): candidate is HTMLElement =>
      candidate instanceof HTMLElement &&
      !candidate.closest("#react-scan-root, [data-agentation-portal]") &&
      (!componentName || getElementContext(candidate).componentName === componentName),
  );
};

export const formatTemplateCss = (template: StyleTemplate) =>
  template.declarations
    .filter(([, value]) => value && value !== "none" && value !== "normal")
    .map(([property, value]) => `  ${property}: ${value};`)
    .join("\n");

export const sendTemplateToAgent = async (template: StyleTemplate, target: Element, destination: string) => {
  const { selector, componentName } = getElementContext(target);
  const targetName = componentName ? `<${componentName}>` : `<${target.tagName.toLowerCase()}>`;
  await createAnnotation({
    comment: `Aplica en el código el estilo de ${template.sourceLabel} a todos los ${targetName} del proyecto (borde, sombra, radio, colores, padding y tipografía).`,
    element: describeElement(target),
    elementPath: selector,
    attributes: {
      destino: destination,
      enviadoEn: new Date().toISOString(),
      [DELIVERY_MODE_ATTRIBUTE]: "ahora",
      plantillaCss: [
        `**Plantilla de estilo** tomada de ${template.sourceLabel}${template.sourceComponent ? ` (<${template.sourceComponent}>)` : ""}:`,
        "```css",
        `${targetName} {`,
        formatTemplateCss(template),
        "}",
        "```",
        "Pásalo a los tokens y clases que ya usa el proyecto (no dejes valores sueltos si hay un token equivalente). Hazlo en el componente compartido si existe, para que cambien todos juntos.",
      ].join("\n"),
    },
  });
  playEventSound("sent");
};
