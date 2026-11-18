interface SettingsRowTextProps {
  label: string;
  hint?: string;
}

export const SettingsRowText = ({ label, hint }: SettingsRowTextProps) => (
  <div>
    <div className="settings-label">{label}</div>
    {hint ? <div className="settings-hint">{hint}</div> : null}
  </div>
);
