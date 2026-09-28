import { cn } from "~web/utils/helpers";

export const SectionTitle = ({ children }: { children: string }) => (
  <div className="text-[10.5px] uppercase tracking-wide text-[#777]">{children}</div>
);

export const ChoiceButton = ({
  isActive,
  onClick,
  children,
}: {
  isActive: boolean;
  onClick: () => void;
  children: string;
}) => (
  <button
    type="button"
    aria-pressed={isActive}
    onClick={onClick}
    className={cn(
      "h-7 px-2 rounded text-[11px] transition-colors",
      isActive ? "text-[#cdb8ff] bg-[#8e61e3]/20" : "text-[#bbb] bg-[#141414] hover:text-white",
    )}
    style={{ border: `1px solid ${isActive ? "#8e61e3" : "#262626"}` }}
  >
    {children}
  </button>
);

export const RangeField = ({
  label,
  value,
  max,
  min = 0,
  step = 1,
  onChange,
}: {
  label: string;
  value: number;
  max: number;
  min?: number;
  step?: number;
  onChange: (nextValue: number) => void;
}) => (
  <label className="flex flex-col gap-1">
    <span className="flex justify-between text-[11px] text-[#bbb]">
      {label}
      <span className="tabular-nums text-[#666]">{value}</span>
    </span>
    <input
      type="range"
      min={min}
      max={max}
      step={step}
      value={value}
      onInput={(event) => onChange(Number(event.currentTarget.value))}
      className="w-full accent-[#8e61e3]"
    />
  </label>
);
