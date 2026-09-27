import { signal } from "@preact/signals";
import { describeElement } from "./describe-element";
import type { MovePlan } from "./find-move-target";

export interface StyleEdit {
  element: HTMLElement;
  property: string;
  value: string;
  previousValue: string | null;
  media: string | null;
  state: string | null;
}

export interface InsertedElement {
  element: HTMLElement;
  description: string;
}

export interface MovedElement {
  element: HTMLElement;
  description: string;
}

interface OriginalLocation {
  parent: Node;
  nextSibling: Node | null;
}

export type InsertSide = "top" | "right" | "bottom" | "left";

export interface EditScope {
  media: string | null;
  state: string | null;
}

const EDIT_ID_ATTRIBUTE = "data-react-scan-edit-id";
const FORCED_STATE_ATTRIBUTE = "data-react-scan-force-state";
const EDITS_STYLESHEET_ID = "react-scan-style-edits";

const originalInlineValues = new Map<HTMLElement, Map<string, string>>();
const originalComputedValues = new Map<HTMLElement, Map<string, string>>();
const scopedEdits = new Map<string, StyleEdit>();
const insertedElements = new Map<HTMLElement, string>();
const originalLocations = new Map<HTMLElement, OriginalLocation>();
const moveDescriptions = new Map<HTMLElement, string>();

const MOVE_POSITION_LABELS: Record<MovePlan["position"], string> = {
  before: "antes de",
  after: "después de",
  inside: "dentro de",
};
let nextEditId = 1;

export const signalStyleEditsVersion = /* @__PURE__ */ signal(0);

const notifyChange = () => {
  signalStyleEditsVersion.value++;
};

const getEditId = (element: HTMLElement) => {
  const existingId = element.getAttribute(EDIT_ID_ATTRIBUTE);
  if (existingId) return existingId;
  const editId = String(nextEditId++);
  element.setAttribute(EDIT_ID_ATTRIBUTE, editId);
  return editId;
};

const getScopedSelector = (element: HTMLElement, state: string | null) => {
  const baseSelector = `[${EDIT_ID_ATTRIBUTE}="${getEditId(element)}"]`;
  if (!state) return baseSelector;
  const stateName = state.replace(/^:+/, "");
  if (state.startsWith("::")) return `${baseSelector}${state}`;
  return `${baseSelector}${state}, ${baseSelector}[${FORCED_STATE_ATTRIBUTE}="${stateName}"]`;
};

const getEditsStylesheet = () => {
  const existingStyle = document.getElementById(EDITS_STYLESHEET_ID);
  if (existingStyle) return existingStyle;
  const styleElement = document.createElement("style");
  styleElement.id = EDITS_STYLESHEET_ID;
  document.head.appendChild(styleElement);
  return styleElement;
};

const renderScopedEdits = () => {
  const rulesBySelector = new Map<string, Array<StyleEdit>>();
  for (const scopedEdit of scopedEdits.values()) {
    const ruleKey = `${scopedEdit.media ?? ""}|${getScopedSelector(scopedEdit.element, scopedEdit.state)}`;
    rulesBySelector.set(ruleKey, [...(rulesBySelector.get(ruleKey) ?? []), scopedEdit]);
  }
  getEditsStylesheet().textContent = Array.from(rulesBySelector, ([ruleKey, ruleEdits]) => {
    const [media, selector] = ruleKey.split("|");
    const declarations = ruleEdits.map((ruleEdit) => `${ruleEdit.property}: ${ruleEdit.value} !important;`).join(" ");
    const rule = `${selector} { ${declarations} }`;
    return media ? `@media ${media} { ${rule} }` : rule;
  }).join("\n");
};

export const applyStyleEdit = (
  element: HTMLElement,
  property: string,
  value: string,
  scope: EditScope = { media: null, state: null },
) => {
  if (scope.media || scope.state) {
    const editKey = `${getEditId(element)}|${scope.media ?? ""}|${scope.state ?? ""}|${property}`;
    scopedEdits.set(editKey, { element, property, value, previousValue: null, media: scope.media, state: scope.state });
    renderScopedEdits();
    notifyChange();
    return;
  }
  const elementOriginals = originalInlineValues.get(element) ?? new Map<string, string>();
  if (!elementOriginals.has(property)) {
    elementOriginals.set(property, element.style.getPropertyValue(property));
    const elementComputedOriginals = originalComputedValues.get(element) ?? new Map<string, string>();
    elementComputedOriginals.set(property, getComputedStyle(element).getPropertyValue(property));
    originalComputedValues.set(element, elementComputedOriginals);
  }
  originalInlineValues.set(element, elementOriginals);
  element.style.setProperty(property, value);
  notifyChange();
};

export const forceElementState = (element: HTMLElement, state: string | null) => {
  const stateName = state && !state.startsWith("::") ? state.replace(/^:+/, "") : null;
  if (stateName) element.setAttribute(FORCED_STATE_ATTRIBUTE, stateName);
  else element.removeAttribute(FORCED_STATE_ATTRIBUTE);
};

const cleanOverlayAttributes = (element: HTMLElement) => {
  element.removeAttribute(EDIT_ID_ATTRIBUTE);
  element.removeAttribute(FORCED_STATE_ATTRIBUTE);
  element.removeAttribute("data-react-scan-current");
  element.removeAttribute("contenteditable");
};

export const duplicateElement = (element: HTMLElement) => {
  const duplicate = element.cloneNode(true);
  if (!(duplicate instanceof HTMLElement)) return null;
  cleanOverlayAttributes(duplicate);
  element.after(duplicate);
  insertedElements.set(duplicate, `copia de \`${describeElement(element)}\`, justo después del original`);
  notifyChange();
  return duplicate;
};

export const insertElement = (referenceElement: HTMLElement, side: InsertSide, newElement: HTMLElement) => {
  const isBefore = side === "top" || side === "left";
  if (isBefore) referenceElement.before(newElement);
  else referenceElement.after(newElement);
  insertedElements.set(
    newElement,
    `nuevo \`${newElement.tagName.toLowerCase()}\` ${isBefore ? "antes de" : "después de"} \`${describeElement(referenceElement)}\``,
  );
  notifyChange();
  return newElement;
};

export const moveElement = (movingElement: HTMLElement, movePlan: MovePlan) => {
  if (!originalLocations.has(movingElement) && movingElement.parentNode) {
    originalLocations.set(movingElement, {
      parent: movingElement.parentNode,
      nextSibling: movingElement.nextSibling,
    });
  }
  if (movePlan.position === "before") movePlan.target.before(movingElement);
  else if (movePlan.position === "after") movePlan.target.after(movingElement);
  else movePlan.target.append(movingElement);
  moveDescriptions.set(
    movingElement,
    `\`${describeElement(movingElement)}\` ${MOVE_POSITION_LABELS[movePlan.position]} \`${describeElement(movePlan.target)}\``,
  );
  notifyChange();
};

export const getMovedElements = (): Array<MovedElement> =>
  Array.from(moveDescriptions, ([element, description]) => ({ element, description }));

export const getInsertedElements = (): Array<InsertedElement> =>
  Array.from(insertedElements, ([element, description]) => ({ element, description })).filter(
    (insertedElement) => insertedElement.element.isConnected,
  );

export const getStyleEdits = (): Array<StyleEdit> => {
  const styleEdits: Array<StyleEdit> = [];
  for (const [element, elementOriginals] of originalInlineValues) {
    for (const [property, originalValue] of elementOriginals) {
      const value = element.style.getPropertyValue(property);
      if (value === originalValue) continue;
      const previousValue = originalComputedValues.get(element)?.get(property) ?? null;
      styleEdits.push({ element, property, value, previousValue, media: null, state: null });
    }
  }
  return [...styleEdits, ...scopedEdits.values()];
};

const restoreInlineValues = (element: HTMLElement, elementOriginals: Map<string, string>) => {
  for (const [property, originalValue] of elementOriginals) {
    if (originalValue) element.style.setProperty(property, originalValue);
    else element.style.removeProperty(property);
  }
};

export const getStyleEditsWithin = (rootElement: Element) =>
  getStyleEdits().filter((styleEdit) => rootElement.contains(styleEdit.element));

export const resetStyleEditsWithin = (rootElement: Element) => {
  for (const [element, elementOriginals] of originalInlineValues) {
    if (!rootElement.contains(element)) continue;
    restoreInlineValues(element, elementOriginals);
    originalInlineValues.delete(element);
    originalComputedValues.delete(element);
  }
  for (const [editKey, scopedEdit] of scopedEdits) {
    if (rootElement.contains(scopedEdit.element)) scopedEdits.delete(editKey);
  }
  renderScopedEdits();
  notifyChange();
};

export const resetStyleEdits = () => {
  for (const [element, elementOriginals] of originalInlineValues) {
    restoreInlineValues(element, elementOriginals);
  }
  originalInlineValues.clear();
  originalComputedValues.clear();
  scopedEdits.clear();
  renderScopedEdits();
  for (const insertedElement of insertedElements.keys()) insertedElement.remove();
  insertedElements.clear();
  for (const [movedElement, originalLocation] of Array.from(originalLocations).reverse()) {
    const isAnchorStillThere = originalLocation.nextSibling?.parentNode === originalLocation.parent;
    originalLocation.parent.insertBefore(movedElement, isAnchorStillThere ? originalLocation.nextSibling : null);
  }
  originalLocations.clear();
  moveDescriptions.clear();
  notifyChange();
};
