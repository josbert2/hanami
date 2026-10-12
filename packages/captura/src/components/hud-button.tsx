import type { ReactNode } from "react";
import { cn } from "@/utils/cn";

interface HudButtonProps {
  label: string;
  icon: ReactNode;
  isActive?: boolean;
  isDisabled?: boolean;
  hint?: string;
  showLabel?: boolean;
  onClick: () => void;
}

export const HudButton = ({ label, icon, isActive, isDisabled, hint, showLabel = true, onClick }: HudButtonProps) => (
  <button
    type="button"
    title={hint ?? label}
    aria-label={label}
    aria-pressed={isActive}
    disabled={isDisabled}
    onClick={onClick}
    className={cn(
      "flex h-[50px] min-w-[48px] flex-col items-center justify-center gap-1 rounded-xlarge px-1.5 text-subheadline font-medium whitespace-nowrap transition-colors",
      isActive ? "bg-white/14 text-white" : "text-zinc-300 hover:bg-white/8 hover:text-white",
      isDisabled && "pointer-events-none opacity-35",
    )}
  >
    <span className="[&>svg]:size-[18px]">{icon}</span>
    {showLabel && <span className="leading-none">{label}</span>}
  </button>
);
