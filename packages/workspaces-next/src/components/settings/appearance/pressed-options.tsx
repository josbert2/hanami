import type { AppearanceOption } from "./appearance-picker";

interface PressedOptionsProps {
  label: string;
  dataKey: "data-unread-mode" | "data-pinned-ask" | "data-nav-style" | "data-glass-mode" | "data-session-rail";
  options: AppearanceOption[];
  value: string;
  onPick: (value: string) => void;
}

export const PressedOptions = ({ label, dataKey, options, value, onPick }: PressedOptionsProps) => (
  <div className="island-size" role="group" aria-label={label}>
    {options.map((option) => (
      <button key={option.id} type="button" {...{ [dataKey]: option.id }} aria-pressed={option.id === value} onClick={() => onPick(option.id)}>
        {option.label}
      </button>
    ))}
  </div>
);
