interface NotifySwitchProps {
  notifyKey: string;
  label: string;
  isOn: boolean;
  onToggle: () => void;
}

export const NotifySwitch = ({ notifyKey, label, isOn, onToggle }: NotifySwitchProps) => (
  <button type="button" className="switch" data-notify={notifyKey} role="switch" aria-checked={isOn} aria-label={label} onClick={onToggle}>
    <i></i>
  </button>
);
