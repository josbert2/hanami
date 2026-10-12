interface SliderFieldProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  resetValue?: number;
  isDisabled?: boolean;
  onChange: (value: number) => void;
  onCommit?: () => void;
}

export const SliderField = ({ label, value, min, max, step = 1, unit = "", resetValue, isDisabled, onChange, onCommit }: SliderFieldProps) => (
  <label className={isDisabled ? "pointer-events-none flex flex-col gap-1 opacity-40" : "flex flex-col gap-1"}>
    <span className="flex items-center justify-between text-callout">
      <span className="text-[var(--text-subtext)]">{label}</span>
      <span className="tabular-nums">
        {Math.round(value)}
        {unit}
      </span>
    </span>
    <input
      type="range"
      min={min}
      max={max}
      step={step}
      value={value}
      disabled={isDisabled}
      title={resetValue === undefined ? undefined : "Doble clic para restablecer"}
      onChange={(event) => onChange(Number(event.target.value))}
      onPointerUp={onCommit}
      onKeyUp={onCommit}
      onDoubleClick={() => {
        if (resetValue === undefined) return;
        onChange(resetValue);
        onCommit?.();
      }}
      className="w-full accent-sky-500"
    />
  </label>
);
