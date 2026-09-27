const PRESET_MEDIA_CONDITIONS = ["(max-width: 767px)", "(min-width: 768px)", "(min-width: 1024px)"];

const collectMediaConditions = (rules: CSSRuleList, conditions: Set<string>) => {
  for (const rule of Array.from(rules)) {
    if (rule instanceof CSSMediaRule) conditions.add(rule.conditionText);
    if ("cssRules" in rule && rule.cssRules instanceof CSSRuleList) collectMediaConditions(rule.cssRules, conditions);
  }
};

export const getMediaConditions = () => {
  const conditions = new Set<string>();
  for (const styleSheet of Array.from(document.styleSheets)) {
    if (styleSheet.ownerNode instanceof Element && styleSheet.ownerNode.id === "react-scan-style-edits") continue;
    try {
      collectMediaConditions(styleSheet.cssRules, conditions);
    } catch {
      continue;
    }
  }
  for (const presetCondition of PRESET_MEDIA_CONDITIONS) conditions.add(presetCondition);
  return Array.from(conditions);
};
