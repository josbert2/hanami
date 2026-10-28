import type { ComponentChildren } from "preact";
import { Icon } from "~web/components/icon";
import { cn } from "~web/utils/helpers";

interface DockButtonProps {
  title: string;
  icon: string;
  hint?: string;
  shortcut?: string;
  tipAlign?: "start" | "end";
  isActive?: boolean;
  className?: string;
  children?: ComponentChildren;
  onClick?: () => void;
  onPointerDown?: (event: PointerEvent) => void;
}

export const DockButton = ({ title, icon, hint, shortcut, tipAlign, isActive = false, className, children, onClick, onPointerDown }: DockButtonProps) => (
  <button
    type="button"
    aria-label={title}
    aria-pressed={isActive}
    onClick={onClick}
    onPointerDown={onPointerDown}
    className={cn("lens-dock-btn", isActive && "is-on", className)}
  >
    <Icon name={icon} size={16} />
    {children}
    <span className={cn("lens-dock-tip", tipAlign && `is-${tipAlign}`)}>
      <b>{title}</b>
      {hint && <span>{hint}</span>}
      {shortcut && <kbd>{shortcut}</kbd>}
    </span>
  </button>
);

export const DockDivider = () => <span className="lens-dock-sep" />;
