import type { MatchedRule } from "~web/utils/get-applied-styles";

interface CodeRulesProps {
  matchedRules: Array<MatchedRule>;
}

interface CodeRuleProps {
  matchedRule: MatchedRule;
}

const IMPORTANT_PATTERN = /\s*!important$/i;

const CodeRule = ({ matchedRule }: CodeRuleProps) => {
  const isInline = matchedRule.source === "inline";
  return (
    <div>
      {!isInline && (
        <div className="text-right text-[11px] text-[#555]">
          {matchedRule.source.startsWith("<") ? matchedRule.source : `<${matchedRule.source}>`}
        </div>
      )}
      {matchedRule.media && (
        <div className="text-[#888]">
          {matchedRule.media} {"{"}
        </div>
      )}
      <div className={matchedRule.media ? "pl-3" : undefined}>
        <div className="break-words text-white">
          {matchedRule.selector} {"{"}
        </div>
        {matchedRule.declarations.map((declaration) => {
          const isImportant = IMPORTANT_PATTERN.test(declaration.value);
          const value = declaration.value.replace(IMPORTANT_PATTERN, "");
          return (
            <div key={declaration.property} className="pl-4 break-words">
              <span className="text-[#c6f432]">{declaration.property}</span>
              <span className="text-[#666]">: </span>
              <span className="text-[#d4d4d4]">{value}</span>
              {isImportant && <span className="text-[#d4d4d4]"> !important</span>}
              <span className="text-[#666]">;</span>
            </div>
          );
        })}
        <div className="text-[#666]">{"}"}</div>
      </div>
      {matchedRule.media && <div className="text-[#888]">{"}"}</div>}
    </div>
  );
};

export const CodeRules = ({ matchedRules }: CodeRulesProps) => {
  if (!matchedRules.length) return <div className="text-white/50">Sin CSS aplicado</div>;
  return (
    <div className="flex flex-col gap-4 font-mono text-[12px] leading-[1.6]">
      {matchedRules.map((matchedRule, ruleIndex) => (
        <CodeRule
          key={`${matchedRule.source}-${matchedRule.selector}-${ruleIndex}`}
          matchedRule={matchedRule}
        />
      ))}
    </div>
  );
};
