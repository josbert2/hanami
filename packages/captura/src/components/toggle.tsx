import { cn } from "@/utils/cn";

interface ToggleProps {
  label: string;
  isOn: boolean;
  onChange: (isOn: boolean) => void;
}

export const Toggle = ({ label, isOn, onChange }: ToggleProps) => (
  <button
    type="button"
    role="switch"
    aria-checked={isOn}
    onClick={() => onChange(!isOn)}
    className="flex w-full items-center justify-between gap-4 rounded-medium px-2 py-1.5 text-left hover:bg-white/5"
  >
    <span>{label}</span>
    <span className={cn("relative h-[18px] w-8 shrink-0 rounded-full transition-colors", isOn ? "bg-primary" : "bg-zinc-600")}>
      <span
        className={cn("absolute top-[2px] size-[14px] rounded-full bg-white shadow transition-transform", isOn ? "translate-x-[16px]" : "translate-x-[2px]")}
      />
    </span>
  </button>
);
