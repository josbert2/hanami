import { useState } from "react";
import { RULE_PRESETS } from "./dialogs-constants";
import { RuleCheckIcon, RulePlusIcon } from "./dialog-icons";

const PRESET_RULES = new Set(RULE_PRESETS.map((preset) => preset.rule));

interface RulesEditorProps {
  id: string;
  initialRules: string[];
  onCommit: (rules: string[]) => void;
}

const joinRules = (presets: string[], customText: string) => [...presets, ...customText.split("\n").map((line) => line.trim()).filter(Boolean)];

// Workspace rules: one tap for the usual ones, plus free lines of your own. They go to Claude with every request.
export const RulesEditor = ({ id, initialRules, onCommit }: RulesEditorProps) => {
  const [presets, setPresets] = useState(() => RULE_PRESETS.map((preset) => preset.rule).filter((rule) => initialRules.includes(rule)));
  const [customText, setCustomText] = useState(() => initialRules.filter((rule) => !PRESET_RULES.has(rule)).join("\n"));
  const [savedCustomText, setSavedCustomText] = useState(customText);

  const togglePreset = (rule: string) => {
    const nextPresets = RULE_PRESETS.map((preset) => preset.rule).filter((candidate) => (candidate === rule ? !presets.includes(rule) : presets.includes(candidate)));
    setPresets(nextPresets);
    onCommit(joinRules(nextPresets, customText));
  };

  return (
    <div className="rules-editor" id={id}>
      <div className="rules-presets">
        {RULE_PRESETS.map((preset) => {
          const isOn = presets.includes(preset.rule);
          return (
            <button key={preset.rule} type="button" className="rule-chip" data-rule={preset.rule} aria-pressed={isOn} title={preset.rule} onClick={() => togglePreset(preset.rule)}>
              {isOn ? <RuleCheckIcon /> : <RulePlusIcon />}
              {preset.label}
            </button>
          );
        })}
      </div>
      <textarea
        className="rules-custom"
        rows={3}
        placeholder="Tus reglas, una por línea: usa pnpm, los textos sin voseo, el backend está en /api…"
        value={customText}
        onChange={(event) => setCustomText(event.target.value)}
        onBlur={() => {
          if (customText === savedCustomText) return;
          setSavedCustomText(customText);
          onCommit(joinRules(presets, customText));
        }}
      />
    </div>
  );
};
