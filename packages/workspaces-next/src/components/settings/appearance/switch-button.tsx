interface SwitchButtonProps {
  id: string;
  label: string;
  isOn: boolean;
  onToggle: () => void;
}

export const SwitchButton = ({ id, label, isOn, onToggle }: SwitchButtonProps) => (
  <button type="button" className="switch" id={id} role="switch" aria-checked={isOn} aria-label={label} onClick={onToggle}>
    <i></i>
  </button>
);
