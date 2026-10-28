import { useSignal } from "@preact/signals";
import { useEffect, useRef } from "preact/hooks";
import { HOVER_EDITOR_MENU_OPEN_MS, HOVER_EDITOR_WIDGET_EASING } from "~web/constants";
import { cn } from "~web/utils/helpers";

interface UnitMenuProps {
  units: Array<string>;
  currentUnit: string;
  onSelect: (unit: string) => void;
  onClose: () => void;
}

export const UnitMenu = ({ units, currentUnit, onSelect, onClose }: UnitMenuProps) => {
  const refMenu = useRef<HTMLDivElement>(null);
  const highlightedIndex = useSignal(Math.max(0, units.indexOf(currentUnit)));

  useEffect(() => {
    const menuElement = refMenu.current;
    if (!menuElement) return;
    menuElement.focus();
    menuElement.animate(
      [
        { opacity: 0, transform: "translateY(-4px) scale(0.96)" },
        { opacity: 1, transform: "none" },
      ],
      { duration: HOVER_EDITOR_MENU_OPEN_MS, easing: HOVER_EDITOR_WIDGET_EASING },
    );
  }, []);

  useEffect(() => {
    const handlePointerDown = (event: PointerEvent) => {
      const anchorElement = refMenu.current?.parentElement;
      if (anchorElement && !event.composedPath().includes(anchorElement)) onClose();
    };
    document.addEventListener("pointerdown", handlePointerDown, true);
    return () => document.removeEventListener("pointerdown", handlePointerDown, true);
  }, [onClose]);

  const handleKeyDown = (event: KeyboardEvent) => {
    event.stopPropagation();
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const direction = event.key === "ArrowDown" ? 1 : -1;
      highlightedIndex.value = (highlightedIndex.value + direction + units.length) % units.length;
    } else if (event.key === "Enter") {
      event.preventDefault();
      onSelect(units[highlightedIndex.value]);
    } else if (event.key === "Escape") {
      onClose();
    }
  };

  return (
    <div
      ref={refMenu}
      tabIndex={-1}
      role="listbox"
      onKeyDown={handleKeyDown}
      className="absolute left-0 top-full z-20 mt-1 min-w-[72px] py-1 rounded bg-[#141414] shadow-lg outline-none"
      style={{ border: "1px solid #222", transformOrigin: "top left" }}
    >
      {units.map((unit, unitIndex) => (
        <button
          key={unit}
          type="button"
          role="option"
          aria-selected={unit === currentUnit}
          onPointerEnter={() => {
            highlightedIndex.value = unitIndex;
          }}
          onClick={() => onSelect(unit)}
          className={cn(
            "flex items-center justify-between w-full gap-3 px-2.5 py-1 text-left text-[12px] transition-colors",
            unitIndex === highlightedIndex.value ? "bg-[#1e1e1e] text-white" : "text-[#999]",
            unit === currentUnit && "text-[#c6f432]",
          )}
        >
          {unit}
          {unit === currentUnit && <span className="text-[10px]">✓</span>}
        </button>
      ))}
    </div>
  );
};
