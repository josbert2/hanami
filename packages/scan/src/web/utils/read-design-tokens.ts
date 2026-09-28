import { DESIGN_TOKENS_MAX_COUNT, TAILWIND_DEFAULT_PALETTE_PATTERN } from "~web/constants";

const ROOT_SELECTOR_PATTERN = /(^|,)\s*(:root|html|:host)\s*(,|$)/;

const collectRootRules = (ruleList: CSSRuleList, rootRules: Array<CSSStyleRule>) => {
  for (const cssRule of Array.from(ruleList)) {
    if (cssRule instanceof CSSStyleRule && ROOT_SELECTOR_PATTERN.test(cssRule.selectorText)) {
      rootRules.push(cssRule);
    } else if ("cssRules" in cssRule && cssRule.cssRules instanceof CSSRuleList) {
      collectRootRules(cssRule.cssRules, rootRules);
    }
  }
};

const readRootVariableNames = () => {
  const rootRules: Array<CSSStyleRule> = [];
  for (const styleSheet of Array.from(document.styleSheets)) {
    try {
      collectRootRules(styleSheet.cssRules, rootRules);
    } catch {
      continue;
    }
  }
  const variableNames = new Set<string>();
  for (const rootRule of rootRules) {
    for (const propertyName of Array.from(rootRule.style)) {
      if (propertyName.startsWith("--") && !TAILWIND_DEFAULT_PALETTE_PATTERN.test(propertyName)) {
        variableNames.add(propertyName);
      }
    }
  }
  return Array.from(variableNames).slice(0, DESIGN_TOKENS_MAX_COUNT);
};

export const readDesignTokens = (element: Element) => {
  const rootStyle = getComputedStyle(document.documentElement);
  const tokenLines = readRootVariableNames()
    .map((variableName) => [variableName, rootStyle.getPropertyValue(variableName).trim()])
    .filter(([, variableValue]) => Boolean(variableValue))
    .map(([variableName, variableValue]) => `${variableName}: ${variableValue};`);
  const fontLines = [
    `Fuente del body: ${getComputedStyle(document.body).fontFamily}`,
    `Fuente del componente: ${getComputedStyle(element).fontFamily}`,
  ];
  return [...fontLines, ...tokenLines].join("\n");
};
