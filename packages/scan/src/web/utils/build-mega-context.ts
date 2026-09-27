import { getDisplayName, isCompositeFiber } from "bippy";
import { getCompositeComponentFromElement } from "~web/views/inspector/utils";
import { describeElement } from "./describe-element";
import { getCleanOuterHtml } from "./format-style-edits";
import { getAppliedStyles } from "./get-applied-styles";
import { getStyleEdits } from "./style-edits";

const MAX_COMPONENT_CHAIN = 8;
const MAX_PROPS = 20;
const MAX_PROP_VALUE_LENGTH = 80;
const MAX_HTML_LENGTH = 1200;

const formatPropValue = (value: unknown): string => {
  if (typeof value === "function") return `ƒ ${value.name || "anónima"}()`;
  if (value === null || value === undefined) return String(value);
  if (typeof value === "object") {
    if ("$$typeof" in value) return "<ReactElement>";
    if (Array.isArray(value)) return `Array(${value.length})`;
    return `{${Object.keys(value).slice(0, 4).join(", ")}${Object.keys(value).length > 4 ? ", …" : ""}}`;
  }
  const text = JSON.stringify(value) ?? String(value);
  return text.length > MAX_PROP_VALUE_LENGTH ? `${text.slice(0, MAX_PROP_VALUE_LENGTH)}…` : text;
};

const getComponentChain = (element: Element) => {
  const { parentCompositeFiber } = getCompositeComponentFromElement(element);
  const componentNames: Array<string> = [];
  let currentFiber = parentCompositeFiber ?? null;
  while (currentFiber && componentNames.length < MAX_COMPONENT_CHAIN) {
    if (isCompositeFiber(currentFiber)) {
      const componentName = getDisplayName(currentFiber.type);
      if (componentName) componentNames.push(componentName);
    }
    currentFiber = currentFiber.return;
  }
  return { componentNames, componentFiber: parentCompositeFiber ?? null };
};

const readDebugSource = (debugSource: unknown) => {
  if (!debugSource || typeof debugSource !== "object") return null;
  const fileName: unknown = Reflect.get(debugSource, "fileName");
  const lineNumber: unknown = Reflect.get(debugSource, "lineNumber");
  return typeof fileName === "string"
    ? `${fileName}${typeof lineNumber === "number" ? `:${lineNumber}` : ""}`
    : null;
};

export const buildMegaContext = (element: Element) => {
  const { componentNames, componentFiber } = getComponentChain(element);
  const rect = element.getBoundingClientRect();
  const computedStyle = getComputedStyle(element);
  const appliedStyles = getAppliedStyles(element);
  const props: Record<string, unknown> = componentFiber?.memoizedProps ?? {};
  const propLines = Object.entries(props)
    .filter(([propName]) => propName !== "children")
    .slice(0, MAX_PROPS)
    .map(([propName, propValue]) => `  - ${propName}: ${formatPropValue(propValue)}`);
  const sourceLocation = readDebugSource(
    componentFiber ? Reflect.get(componentFiber, "_debugSource") : null,
  );
  const elementEdits = getStyleEdits().filter((styleEdit) => styleEdit.element === element);
  const cleanHtml = element instanceof HTMLElement ? getCleanOuterHtml(element) : element.outerHTML;

  const sections = [
    "## Contexto de react-scan (Mega)",
    `- Elemento: \`${describeElement(element)}\``,
    componentNames.length
      ? `- Componente: <${componentNames[0]}>`
      : "- Componente: (no encontrado)",
    componentNames.length > 1
      ? `- Árbol: ${componentNames.map((name) => `<${name}>`).join(" › ")}`
      : "",
    sourceLocation ? `- Archivo: ${sourceLocation}` : "",
    `- Caja: ${Math.round(rect.width)}×${Math.round(rect.height)} en (${Math.round(rect.left)}, ${Math.round(rect.top)})`,
    `- Layout: display ${computedStyle.display}, position ${computedStyle.position}`,
    propLines.length ? `- Props:\n${propLines.join("\n")}` : "",
    appliedStyles.matchedRules.length
      ? `### CSS aplicado\n\`\`\`css\n${appliedStyles.matchedRules
          .map(
            (matchedRule) =>
              `${matchedRule.media ? `${matchedRule.media} ` : ""}${matchedRule.selector} { ${matchedRule.declarations
                .map((declaration) => `${declaration.property}: ${declaration.value};`)
                .join(" ")} } /* ${matchedRule.source} */`,
          )
          .join("\n")}\n\`\`\``
      : "",
    elementEdits.length
      ? `### Cambios probados en el editor\n\`\`\`css\n${elementEdits
          .map((styleEdit) => `${styleEdit.property}: ${styleEdit.value};`)
          .join("\n")}\n\`\`\``
      : "",
    `### HTML\n\`\`\`html\n${cleanHtml.length > MAX_HTML_LENGTH ? `${cleanHtml.slice(0, MAX_HTML_LENGTH)}…` : cleanHtml}\n\`\`\``,
  ];
  return sections.filter(Boolean).join("\n");
};
