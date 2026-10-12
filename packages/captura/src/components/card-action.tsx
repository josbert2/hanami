import type { ReactNode } from "react";
import { cn } from "@/utils/cn";

interface CardActionProps {
  label: string;
  icon: ReactNode;
  className?: string;
  onClick: () => void;
}

export const CardAction = ({ label, icon, className, onClick }: CardActionProps) => (
  <button
    type="button"
    title={label}
    aria-label={label}
    onMouseDown={(event) => event.stopPropagation()}
    onClick={(event) => {
      event.stopPropagation();
      onClick();
    }}
    className={cn(
      "grid size-7 place-items-center rounded-full bg-zinc-900/80 text-white shadow ring-1 ring-white/15 backdrop-blur transition hover:bg-zinc-800 [&>svg]:size-[14px]",
      className,
    )}
  >
    {icon}
  </button>
);
