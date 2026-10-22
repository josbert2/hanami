// Bundled into the emulated page (server/build-css-pro.ts): the editor logic of Lens' CSS Pro panel, run against the
// real element. The panel in the lab only renders snapshots and sends edits back.
import { convertLength } from "~web/utils/convert-length";
import { describeElement } from "~web/utils/describe-element";
import { getAppliedStyles } from "~web/utils/get-applied-styles";
import { getMediaConditions } from "~web/utils/get-media-conditions";
import { findBackgroundAncestor } from "~web/utils/read-css-color";
import { applyStyleEdit, forceElementState, getStyleEdits, resetStyleEdits } from "~web/utils/style-edits";
import type { EditScope, StyleEdit } from "~web/utils/style-edits";

interface MobileLabTools {
  findElementById: (elementId: number) => Element | null;
  getElementId: (element: Element) => number;
}

const readTools = (): MobileLabTools | null => (window as unknown as { __mobileLab?: MobileLabTools }).__mobileLab ?? null;

const findEditable = (nodeId: number) => {
  const element = readTools()?.findElementById(nodeId);
  return element instanceof HTMLElement ? element : null;
};

const readComputed = (element: Element) => {
  const computedStyle = getComputedStyle(element);
  const computed: Record<string, string> = {};
  for (let propertyIndex = 0; propertyIndex < computedStyle.length; propertyIndex++) {
    const property = computedStyle[propertyIndex];
    computed[property] = computedStyle.getPropertyValue(property);
  }
  return computed;
};

const readFontSize = (element: Element) => Number.parseFloat(getComputedStyle(element).fontSize) || 16;

const formatEditGroup = (selector: string, edits: Array<StyleEdit>) => {
  const body = edits.map((edit) => `  ${edit.property}: ${edit.value};`).join("\n");
  const rule = `${selector}${edits[0].state ?? ""} {\n${body}\n}`;
  return edits[0].media ? `@media ${edits[0].media} {\n${rule}\n}` : rule;
};

// Same grouping as Lens' "Copiar CSS": one block per element, media and state.
const formatEditsAsCss = (edits: Array<StyleEdit>) => {
  const groups = new Map<string, { selector: string; edits: Array<StyleEdit> }>();
  for (const edit of edits) {
    const selector = describeElement(edit.element);
    const groupKey = `${selector}|${edit.media ?? ""}|${edit.state ?? ""}`;
    const group = groups.get(groupKey) ?? { selector, edits: [] };
    group.edits.push(edit);
    groups.set(groupKey, group);
  }
  return Array.from(groups.values(), (group) => formatEditGroup(group.selector, group.edits)).join("\n\n");
};

const snapshot = (nodeId: number) => {
  const element = findEditable(nodeId);
  if (!element) return null;
  const appliedStyles = getAppliedStyles(element);
  const rect = element.getBoundingClientRect();
  const parent = element.parentElement ?? document.documentElement;
  const parentRect = parent.getBoundingClientRect();
  const backgroundAncestor = findBackgroundAncestor(element);
  const ancestorStyle = backgroundAncestor ? getComputedStyle(backgroundAncestor) : null;
  const edits = getStyleEdits();
  const elementEdits = edits.filter((edit) => edit.element === element);
  const mediaConditions = getMediaConditions();
  return {
    nodeId,
    description: describeElement(element),
    computed: readComputed(element),
    longhands: Object.fromEntries(appliedStyles.longhands),
    declarations: appliedStyles.declarations,
    matchedRules: appliedStyles.matchedRules,
    mediaConditions,
    activeMediaConditions: mediaConditions.filter((mediaCondition) => window.matchMedia(mediaCondition).matches),
    box: { left: rect.left, top: rect.top, width: rect.width, height: rect.height },
    lengthContext: {
      parentWidth: parentRect.width,
      parentHeight: parentRect.height,
      parentFontSize: readFontSize(parent),
      fontSize: readFontSize(element),
      rootFontSize: readFontSize(document.documentElement),
      viewportWidth: window.innerWidth,
      viewportHeight: window.innerHeight,
    },
    inheritedBackground:
      backgroundAncestor && ancestorStyle
        ? {
            nodeId: readTools()?.getElementId(backgroundAncestor) ?? null,
            label: describeElement(backgroundAncestor),
            backgroundColor: ancestorStyle.backgroundColor,
            backgroundImage: ancestorStyle.backgroundImage,
          }
        : null,
    changeCount: edits.length,
    elementChangeCount: elementEdits.length,
    editsCss: formatEditsAsCss(edits),
    elementEditsCss: formatEditsAsCss(elementEdits),
  };
};

const previewOriginals = new Map<string, { value: string; priority: string }>();

const preview = (nodeId: number, property: string, value: string | null) => {
  const element = findEditable(nodeId);
  if (!element) return;
  const previewKey = `${nodeId}|${property}`;
  if (value === null) {
    const original = previewOriginals.get(previewKey);
    if (!original) return;
    if (original.value) element.style.setProperty(property, original.value, original.priority);
    else element.style.removeProperty(property);
    previewOriginals.delete(previewKey);
    return;
  }
  if (!previewOriginals.has(previewKey)) {
    previewOriginals.set(previewKey, {
      value: element.style.getPropertyValue(property),
      priority: element.style.getPropertyPriority(property),
    });
  }
  element.style.setProperty(property, value, "important");
};

const edit = (nodeId: number, property: string, value: string, scope: EditScope) => {
  const element = findEditable(nodeId);
  if (element) {
    previewOriginals.delete(`${nodeId}|${property}`);
    applyStyleEdit(element, property, value, scope);
  }
  return snapshot(nodeId);
};

const setState = (nodeId: number, state: string | null) => {
  const element = findEditable(nodeId);
  if (element) forceElementState(element, state);
  return snapshot(nodeId);
};

const convert = (nodeId: number, property: string, unit: string) => {
  const element = findEditable(nodeId);
  return element ? convertLength(element, property, unit) : "";
};

const reset = (nodeId: number) => {
  resetStyleEdits();
  return snapshot(nodeId);
};

(window as unknown as { __mobileLabCssPro: unknown }).__mobileLabCssPro = { snapshot, preview, edit, setState, convert, reset };
