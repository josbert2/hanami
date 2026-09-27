export interface StyleDeclaration {
  property: string;
  value: string;
}

export interface MediaBlock {
  condition: string;
  declarations: Array<StyleDeclaration>;
}

export interface MatchedRule {
  selector: string;
  media: string | null;
  source: string;
  declarations: Array<StyleDeclaration>;
}

export interface AppliedStyles {
  declarations: Array<StyleDeclaration>;
  mediaBlocks: Array<MediaBlock>;
  longhands: Map<string, string>;
  matchedRules: Array<MatchedRule>;
}

interface StyleCollector {
  baseDeclarations: Map<string, string>;
  mediaDeclarations: Map<string, Map<string, string>>;
  longhands: Map<string, string>;
  matchedRules: Array<MatchedRule>;
}

const splitDeclarations = (cssText: string) => {
  const parts: Array<string> = [];
  let current = "";
  let parenDepth = 0;
  let quote: string | null = null;
  for (const character of cssText) {
    if (quote) {
      if (character === quote) quote = null;
    } else if (character === '"' || character === "'") {
      quote = character;
    } else if (character === "(") {
      parenDepth++;
    } else if (character === ")") {
      parenDepth--;
    } else if (character === ";" && parenDepth === 0) {
      parts.push(current);
      current = "";
      continue;
    }
    current += character;
  }
  parts.push(current);
  return parts;
};

const parseDeclarations = (style: CSSStyleDeclaration): Array<StyleDeclaration> =>
  splitDeclarations(style.cssText)
    .map((part) => {
      const separatorIndex = part.indexOf(":");
      if (separatorIndex === -1) return null;
      return {
        property: part.slice(0, separatorIndex).trim(),
        value: part.slice(separatorIndex + 1).trim(),
      };
    })
    .filter(
      (declaration): declaration is StyleDeclaration =>
        declaration !== null &&
        Boolean(declaration.property) &&
        Boolean(declaration.value) &&
        !declaration.property.startsWith("--"),
    );

const readDeclarations = (style: CSSStyleDeclaration, into: Map<string, string>) => {
  for (const declaration of parseDeclarations(style)) {
    into.delete(declaration.property);
    into.set(declaration.property, declaration.value);
  }
};

const isToolingStylesheet = (styleSheet: CSSStyleSheet) =>
  styleSheet.ownerNode instanceof Element && styleSheet.ownerNode.id.startsWith("agentation");

const getFileName = (path: string) => path.split(/[?#]/)[0].split("/").pop() || path;

const getSourceLabel = (styleSheet: CSSStyleSheet) => {
  const ownerNode = styleSheet.ownerNode;
  if (ownerNode instanceof Element) {
    if (ownerNode.id === "react-scan-style-edits") return "react-scan";
    const viteSourcePath = ownerNode.getAttribute("data-vite-dev-id");
    if (viteSourcePath) return getFileName(viteSourcePath);
  }
  if (styleSheet.href) return getFileName(styleSheet.href);
  return "<style>";
};

const readLonghands = (style: CSSStyleDeclaration, into: Map<string, string>) => {
  for (const property of Array.from(style)) {
    if (!property.startsWith("--")) into.set(property, style.getPropertyValue(property));
  }
};

const matchesSelector = (element: Element, selectorText: string) => {
  try {
    return element.matches(selectorText);
  } catch {
    return false;
  }
};

const readRuleList = (
  element: Element,
  rules: CSSRuleList,
  mediaCondition: string | null,
  source: string,
  collector: StyleCollector,
) => {
  for (const rule of Array.from(rules)) {
    if (rule instanceof CSSStyleRule) {
      if (!matchesSelector(element, rule.selectorText)) continue;
      readLonghands(rule.style, collector.longhands);
      collector.matchedRules.push({
        selector: rule.selectorText,
        media: mediaCondition,
        source,
        declarations: parseDeclarations(rule.style),
      });
      if (mediaCondition === null) {
        readDeclarations(rule.style, collector.baseDeclarations);
      } else {
        const blockDeclarations =
          collector.mediaDeclarations.get(mediaCondition) ?? new Map<string, string>();
        readDeclarations(rule.style, blockDeclarations);
        collector.mediaDeclarations.set(mediaCondition, blockDeclarations);
      }
    } else if (rule instanceof CSSMediaRule) {
      if (!window.matchMedia(rule.conditionText).matches) continue;
      readRuleList(element, rule.cssRules, `@media ${rule.conditionText}`, source, collector);
    } else if ("cssRules" in rule && rule.cssRules instanceof CSSRuleList) {
      readRuleList(element, rule.cssRules, mediaCondition, source, collector);
    }
  }
};

const toSortedDeclarations = (declarations: Map<string, string>) =>
  Array.from(declarations, ([property, value]) => ({ property, value })).sort((first, second) =>
    first.property.localeCompare(second.property),
  );

export const getAppliedStyles = (element: Element): AppliedStyles => {
  const collector: StyleCollector = {
    baseDeclarations: new Map<string, string>(),
    mediaDeclarations: new Map<string, Map<string, string>>(),
    longhands: new Map<string, string>(),
    matchedRules: [],
  };

  for (const styleSheet of Array.from(document.styleSheets)) {
    if (isToolingStylesheet(styleSheet)) continue;
    let rules: CSSRuleList;
    try {
      rules = styleSheet.cssRules;
    } catch {
      continue;
    }
    readRuleList(element, rules, null, getSourceLabel(styleSheet), collector);
  }

  if (element instanceof HTMLElement) {
    readDeclarations(element.style, collector.baseDeclarations);
    readLonghands(element.style, collector.longhands);
    const inlineDeclarations = parseDeclarations(element.style);
    if (inlineDeclarations.length) {
      collector.matchedRules.push({
        selector: "element.style",
        media: null,
        source: "inline",
        declarations: inlineDeclarations,
      });
    }
  }

  return {
    declarations: toSortedDeclarations(collector.baseDeclarations),
    mediaBlocks: Array.from(collector.mediaDeclarations, ([condition, declarations]) => ({
      condition,
      declarations: toSortedDeclarations(declarations),
    })),
    longhands: collector.longhands,
    matchedRules: collector.matchedRules.reverse(),
  };
};
