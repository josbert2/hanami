import type { ReactNode } from "react";
import { cn } from "@/utils/cn";

interface SegmentedOption<OptionId extends string> {
  id: OptionId;
  label: ReactNode;
  title?: string;
}

interface SegmentedControlProps<OptionId extends string> {
  options: Array<SegmentedOption<OptionId>>;
  value: OptionId;
  onChange: (value: OptionId) => void;
  className?: string;
  isOnDarkSurface?: boolean;
}

export const SegmentedControl = <OptionId extends string>({ options, value, onChange, className, isOnDarkSurface }: SegmentedControlProps<OptionId>) => (
  <div className={cn("flex rounded-medium p-0.5", isOnDarkSurface ? "bg-white/8" : "bg-[var(--surface-stack)]", className)}>
    {options.map((option) => (
      <button
        key={option.id}
        type="button"
        title={option.title}
        onClick={() => onChange(option.id)}
        className={cn(
          "flex h-7 flex-1 items-center justify-center gap-1 rounded-small px-2 whitespace-nowrap text-callout font-medium transition-colors [&>svg]:size-[15px]",
          isOnDarkSurface
            ? value === option.id
              ? "bg-white/15 text-white"
              : "text-zinc-400 hover:text-white"
            : value === option.id
              ? "bg-[var(--surface-menu)] shadow-sm"
              : "text-[var(--text-subtext)] hover:text-[var(--text-default)]",
        )}
      >
        {option.label}
      </button>
    ))}
  </div>
);
