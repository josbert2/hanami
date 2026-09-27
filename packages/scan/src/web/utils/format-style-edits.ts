import { getDisplayName } from "bippy";
import { getCompositeComponentFromElement } from "~web/views/inspector/utils";
import type { InsertedElement, MovedElement, StyleEdit } from "./style-edits";

const MAX_SELECTOR_DEPTH = 4;

const getCssSelector = (element: Element) => {
  const selectorParts: Array<string> = [];
  let currentElement: Element | null = element;
  while (currentElement && currentElement !== document.body && selectorParts.length < MAX_SELECTOR_DEPTH) {
    if (currentElement.id) {
      selectorParts.unshift(`#${CSS.escape(currentElement.id)}`);
      break;
    }
    const tagName = currentElement.tagName.toLowerCase();
    const classNames = Array.from(currentElement.classList)
      .slice(0, 2)
      .map((className) => `.${CSS.escape(className)}`)
      .join("");
    const parentElement: Element | null = currentElement.parentElement;
    const sameTagSiblings = parentElement
      ? Array.from(parentElement.children).filter((sibling) => sibling.tagName === currentElement?.tagName)
      : [];
    const nthChild =
      !classNames && parentElement && sameTagSiblings.length > 1
        ? `:nth-child(${Array.from(parentElement.children).indexOf(currentElement) + 1})`
        : "";
    selectorParts.unshift(`${tagName}${classNames}${nthChild}`);
    if (classNames) break;
    currentElement = parentElement;
  }
  return selectorParts.join(" > ");
};

const getComponentName = (element: Element) => {
  const { parentCompositeFiber } = getCompositeComponentFromElement(element);
  return parentCompositeFiber ? getDisplayName(parentCompositeFiber.type) : null;
};

interface EditGroup {
  element: HTMLElement;
  media: string | null;
  state: string | null;
  edits: Array<StyleEdit>;
}

const groupEdits = (styleEdits: Array<StyleEdit>) => {
  const editGroups: Array<EditGroup> = [];
  for (const styleEdit of styleEdits) {
    const existingGroup = editGroups.find(
      (editGroup) =>
        editGroup.element === styleEdit.element &&
        editGroup.media === styleEdit.media &&
        editGroup.state === styleEdit.state,
    );
    if (existingGroup) existingGroup.edits.push(styleEdit);
    else editGroups.push({ element: styleEdit.element, media: styleEdit.media, state: styleEdit.state, edits: [styleEdit] });
  }
  return editGroups;
};

const toRuleBlock = (editGroup: EditGroup) => {
  const indent = editGroup.media ? "    " : "  ";
  const rule = `${getCssSelector(editGroup.element)}${editGroup.state ?? ""} {\n${editGroup.edits
    .map((styleEdit) => `${indent}${styleEdit.property}: ${styleEdit.value};`)
    .join("\n")}\n${editGroup.media ? "  " : ""}}`;
  return editGroup.media ? `@media ${editGroup.media} {\n  ${rule}\n}` : rule;
};

export const formatEditsAsCss = (styleEdits: Array<StyleEdit>) =>
  groupEdits(styleEdits)
    .map((editGroup) => {
      const componentName = getComponentName(editGroup.element);
      const componentComment = componentName ? `/* <${componentName}> */\n` : "";
      return `${componentComment}${toRuleBlock(editGroup)}`;
    })
    .join("\n\n");

export const getCleanOuterHtml = (element: HTMLElement) => {
  const cleanCopy = element.cloneNode(true);
  if (!(cleanCopy instanceof HTMLElement)) return element.outerHTML;
  const isEditableByOverlay = element.getAttribute("data-react-scan-current") === "editable";
  for (const copiedElement of [cleanCopy, ...Array.from(cleanCopy.querySelectorAll("*"))]) {
    for (const attribute of Array.from(copiedElement.attributes)) {
      if (attribute.name.startsWith("data-react-scan-")) copiedElement.removeAttribute(attribute.name);
    }
  }
  if (isEditableByOverlay) cleanCopy.removeAttribute("contenteditable");
  return cleanCopy.outerHTML;
};

const formatInsertedElements = (insertedElements: Array<InsertedElement>) =>
  insertedElements.length
    ? `\n\nTambién agregué estos elementos:\n${insertedElements
        .map((insertedElement) => {
          const outerHtml = getCleanOuterHtml(insertedElement.element);
          return `- ${insertedElement.description}:\n\`\`\`html\n${outerHtml}\n\`\`\``;
        })
        .join("\n")}`
    : "";

const formatMovedElements = (movedElements: Array<MovedElement>) =>
  movedElements.length
    ? `\n\nTambién moví estos elementos en el JSX (muévelos en el componente, no con JavaScript):\n${movedElements
        .map((movedElement) => `- ${movedElement.description}`)
        .join("\n")}`
    : "";

export const formatEditsAsPrompt = (
  styleEdits: Array<StyleEdit>,
  insertedElements: Array<InsertedElement> = [],
  movedElements: Array<MovedElement> = [],
) => {
  const groupSections = groupEdits(styleEdits).map((editGroup) => {
    const componentName = getComponentName(editGroup.element);
    const location = componentName
      ? `El elemento \`${getCssSelector(editGroup.element)}\` que renderiza el componente <${componentName}>`
      : `El elemento \`${getCssSelector(editGroup.element)}\``;
    return `${location}:\n\`\`\`css\n${toRuleBlock(editGroup)}\n\`\`\``;
  });
  const styleSection = groupSections.length
    ? `Aplica estos cambios de estilo en el código fuente de la app, en el archivo del componente o en su hoja de estilos (no como estilos inline):\n\n${groupSections.join("\n\n")}`
    : "Aplica estos cambios en el código fuente de la app:";
  return `${styleSection}${formatInsertedElements(insertedElements)}${formatMovedElements(movedElements)}`;
};

const formatScope = (editGroup: EditGroup) =>
  [editGroup.state && `en ${editGroup.state}`, editGroup.media && `con @media ${editGroup.media}`]
    .filter(Boolean)
    .join(", ");

export const formatEditsAsChangeList = (styleEdits: Array<StyleEdit>) =>
  groupEdits(styleEdits)
    .map((editGroup) => {
      const componentName = getComponentName(editGroup.element);
      const scope = formatScope(editGroup);
      const heading = `\`${getCssSelector(editGroup.element)}\`${componentName ? ` en <${componentName}>` : ""}${scope ? ` (${scope})` : ""}`;
      const changeLines = editGroup.edits.map((styleEdit) =>
        styleEdit.previousValue
          ? `  ${styleEdit.property}: ${styleEdit.previousValue} → ${styleEdit.value}`
          : `  ${styleEdit.property}: ${styleEdit.value}`,
      );
      return `${heading}\n${changeLines.join("\n")}`;
    })
    .join("\n\n");

export const getElementContext = (element: Element) => {
  const componentName = getComponentName(element);
  return {
    selector: getCssSelector(element),
    componentName,
  };
};
