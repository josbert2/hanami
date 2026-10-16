import type { ChoiceOption } from "./types";
import { handleRadioKeys } from "./utils/handle-radio-keys";

interface ChoiceGroupProps {
  labelId: string;
  options: readonly ChoiceOption[];
  value: string;
  onChange: (value: string) => void;
  variant?: "pills" | "cards";
}

// One answer out of a few, as pills or as cards with a line of explanation. A real radiogroup: one tab stop, arrows move.
export const ChoiceGroup = ({ labelId, options, value, onChange, variant = "pills" }: ChoiceGroupProps) => {
  const hasChecked = options.some((option) => option.value === value);
  return (
    <div className="choice" data-variant={variant} role="radiogroup" aria-labelledby={labelId} onKeyDown={(event) => handleRadioKeys(event, options.map((option) => option.value), value, onChange)}>
      {options.map((option, index) => {
        const isChecked = option.value === value;
        return (
          <button key={option.value} type="button" role="radio" aria-checked={isChecked} tabIndex={isChecked || (!hasChecked && index === 0) ? 0 : -1} data-value={option.value} onClick={() => onChange(option.value)}>
            {variant === "cards" ? (
              <span className="thumb" data-mode={option.value} aria-hidden="true">
                <i />
              </span>
            ) : null}
            <span className="choice-label">{option.label}</span>
            {option.hint ? <span className="choice-hint">{option.hint}</span> : null}
          </button>
        );
      })}
    </div>
  );
};
