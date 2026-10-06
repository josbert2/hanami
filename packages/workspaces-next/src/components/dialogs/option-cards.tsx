import type { ComposerOption, ComposerSettingKey } from "@/components/composer/composer-types";
import { describePickerOption } from "@/components/composer/picker-details";
import { OPTION_SHORT } from "./dialogs-constants";

interface OptionCardsProps {
  selectId: string;
  kind: Extract<ComposerSettingKey, "model" | "access">;
  label: string;
  className: string;
  options: ComposerOption[];
  value: string;
  onChange: (value: string) => void;
}

// Model and access as cards that explain themselves; the hidden select keeps the value the form sends.
export const OptionCards = ({ selectId, kind, label, className, options, value, onChange }: OptionCardsProps) => (
  <>
    <select id={selectId} hidden value={value} onChange={(event) => onChange(event.target.value)}>
      {options.map((option) => (
        <option key={option.id} value={option.id}>
          {option.label}
        </option>
      ))}
    </select>
    <div className={`wsd-options ${className}`} id={`${selectId}-cards`} role="radiogroup" aria-label={label}>
      {options.map((option) => {
        const detail = describePickerOption(kind, option.id);
        const hint = kind === "model" ? OPTION_SHORT[option.id] : detail.description;
        return (
          <button key={option.id} type="button" className="wsd-option" role="radio" aria-checked={option.id === value} data-value={option.id} onClick={() => onChange(option.id)}>
            {kind === "access" && detail.icon ? <span className="wsd-option-icon">{detail.icon}</span> : null}
            <span className="wsd-option-text">
              <b>{option.label}</b>
              {hint ? <small>{hint}</small> : null}
            </span>
          </button>
        );
      })}
    </div>
  </>
);
