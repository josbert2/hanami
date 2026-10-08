import { type ReactNode, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { CheckIcon, ChevronIcon } from "@/components/composer/composer-icons";
import { PICKER_MENU_GAP_PX, PICKER_VIEWPORT_MARGIN_PX } from "@/components/composer/composer-constants";

export interface StudioPickerOption {
  id: string;
  label: string;
  description?: string;
  icon?: ReactNode;
  /** Shown first, under its own heading (e.g. "Sugeridas"). */
  group?: string;
}

interface StudioPickerProps {
  label: string;
  title: string;
  options: StudioPickerOption[];
  /** Several ids (multiple) or one ("" = nothing). */
  value: string[] | string;
  onChange: (value: string[] | string) => void;
  /** What the trigger says when nothing is chosen. */
  placeholder: string;
  icon?: ReactNode;
  isMultiple?: boolean;
  /** Actions instead of a value: picking runs it and closes, nothing stays checked. */
  isAction?: boolean;
  searchable?: boolean;
  /** "block" fills its column (the form); "pill" sits in a toolbar (the chat). */
  variant?: "block" | "pill";
  emptyText?: string;
  /** A custom trigger (icon button) instead of the label pill. */
  trigger?: { content: ReactNode; className: string };
  /** Mixed menus: what's checked and what a pick does; the menu stays open when keepOpen says so. */
  isChecked?: (optionId: string) => boolean;
  onPick?: (optionId: string) => void;
  keepOpen?: (optionId: string) => boolean;
}

interface Placement {
  left: number;
  top: number;
  side: "top" | "bottom";
  width: number;
}

const SEARCH_THRESHOLD = 7;

// The Estudio's select: the composer's glass menu (same classes) with a search box, groups and multiple choice.
export const StudioPicker = ({ label, title, options, value, onChange, placeholder, icon, isMultiple = false, isAction = false, searchable, variant = "block", emptyText = "Nada coincide", trigger, isChecked, onPick, keepOpen }: StudioPickerProps) => {
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [placement, setPlacement] = useState<Placement | null>(null);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const chosen = Array.isArray(value) ? value : value ? [value] : [];
  const hasSearch = searchable ?? options.length > SEARCH_THRESHOLD;

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const matching = options.filter((option) => !needle || option.label.toLowerCase().includes(needle) || option.description?.toLowerCase().includes(needle));
    // Chosen ones float up in a multiple picker, so what's on is always in sight.
    if (!isMultiple) return matching;
    const picked = matching.filter((option) => chosen.includes(option.id)).map((option) => ({ ...option, group: "Elegidas" }));
    return [...picked, ...matching.filter((option) => !chosen.includes(option.id))];
  }, [options, query, isMultiple, chosen.join("|")]);

  const close = (returnFocus = false) => {
    setIsOpen(false);
    setPlacement(null);
    setQuery("");
    if (returnFocus) triggerRef.current?.focus();
  };

  const pick = (optionId: string) => {
    if (onPick) {
      onPick(optionId);
      if (!keepOpen?.(optionId)) close(true);
      return;
    }
    if (isMultiple) {
      onChange(chosen.includes(optionId) ? chosen.filter((id) => id !== optionId) : [...chosen, optionId]);
      return;
    }
    onChange(isAction ? optionId : optionId === chosen[0] ? "" : optionId);
    close(true);
  };

  useLayoutEffect(() => {
    const trigger = triggerRef.current;
    const menu = menuRef.current;
    if (!isOpen || !trigger || !menu || placement) return;
    const rect = trigger.getBoundingClientRect();
    const fitsBelow = rect.bottom + PICKER_MENU_GAP_PX + menu.offsetHeight <= window.innerHeight - PICKER_VIEWPORT_MARGIN_PX;
    const width = Math.max(rect.width, 280);
    const top = fitsBelow ? rect.bottom + PICKER_MENU_GAP_PX : rect.top - PICKER_MENU_GAP_PX - menu.offsetHeight;
    const left = Math.max(PICKER_VIEWPORT_MARGIN_PX, Math.min(rect.left, window.innerWidth - PICKER_VIEWPORT_MARGIN_PX - width));
    setPlacement({ left: left + window.scrollX, top: Math.max(PICKER_VIEWPORT_MARGIN_PX, top) + window.scrollY, side: fitsBelow ? "bottom" : "top", width });
    setActiveIndex(Math.max(0, visible.findIndex((option) => chosen.includes(option.id))));
    if (hasSearch) searchRef.current?.focus({ preventScroll: true });
    else menu.querySelector<HTMLButtonElement>(".picker-option")?.focus({ preventScroll: true });
  }, [isOpen, placement]);

  useEffect(() => {
    if (!isOpen) return;
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node | null;
      if (target && (menuRef.current?.contains(target) || triggerRef.current?.contains(target))) return;
      close();
    };
    const onResize = () => close();
    document.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("resize", onResize);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("resize", onResize);
    };
  }, [isOpen]);

  useEffect(() => {
    menuRef.current?.querySelector<HTMLElement>(`[data-index="${activeIndex}"]`)?.scrollIntoView({ block: "nearest" });
  }, [activeIndex]);

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === "ArrowDown") setActiveIndex((index) => Math.min(visible.length - 1, index + 1));
    else if (event.key === "ArrowUp") setActiveIndex((index) => Math.max(0, index - 1));
    else if (event.key === "Enter" && visible[activeIndex]) pick(visible[activeIndex].id);
    else if (event.key === "Escape") close(true);
    else if (event.key === "Tab") close();
    else return;
    event.preventDefault();
    event.stopPropagation();
  };

  const chosenOptions = options.filter((option) => chosen.includes(option.id));
  const triggerText = isAction || !chosenOptions.length ? placeholder : isMultiple ? (chosenOptions.length === 1 ? chosenOptions[0]!.label : `${chosenOptions.length} elegidas`) : chosenOptions[0]!.label;
  let lastGroup: string | undefined;

  const menu = isOpen ? (
    <div
      className="picker-menu sx-picker-menu"
      role="listbox"
      aria-multiselectable={isMultiple || undefined}
      ref={menuRef}
      data-side={placement?.side}
      style={{ left: placement?.left ?? -9999, top: placement?.top ?? 0, width: placement?.width }}
      onKeyDown={onKeyDown}
    >
      <div className="picker-title sx-picker-title">
        <span>{title}</span>
        {isMultiple && chosen.length > 0 && (
          <button type="button" className="sx-link" onClick={() => onChange([])}>
            Quitar todas
          </button>
        )}
      </div>
      {hasSearch && <input ref={searchRef} className="sx-input sx-picker-search" placeholder="Buscar…" value={query} onChange={(event) => (setQuery(event.target.value), setActiveIndex(0))} />}
      <div className="sx-picker-list">
        {visible.map((option, index) => {
          const isChosen = isChecked ? isChecked(option.id) : !isAction && chosen.includes(option.id);
          const heading = option.group && option.group !== lastGroup && !query ? option.group : null;
          lastGroup = option.group;
          return (
            <div key={option.id}>
              {heading && <div className="sx-picker-group">{heading}</div>}
              <button
                type="button"
                className="picker-option"
                role="option"
                data-index={index}
                data-active={index === activeIndex || undefined}
                aria-selected={isChosen}
                onMouseEnter={() => setActiveIndex(index)}
                onClick={() => pick(option.id)}
              >
                {option.icon ? <span className="picker-icon">{option.icon}</span> : <span />}
                <span className="picker-text">
                  <span className="picker-option-label">{option.label}</span>
                  {option.description ? <span className="picker-description">{option.description}</span> : null}
                </span>
                <span />
                <span className="picker-check">{isChosen ? <CheckIcon /> : null}</span>
              </button>
            </div>
          );
        })}
        {!visible.length && <p className="sx-hint sx-picker-empty">{emptyText}</p>}
      </div>
    </div>
  ) : null;

  return (
    <>
      <button
        type="button"
        ref={triggerRef}
        className={trigger ? trigger.className : `picker-trigger sx-picker-trigger is-${variant}${chosenOptions.length && !isAction ? " has-value" : ""}`}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-label={label}
        title={chosenOptions.length > 1 ? chosenOptions.map((option) => option.label).join(", ") : label}
        onClick={() => (isOpen ? close() : setIsOpen(true))}
        onKeyDown={(event) => {
          if ((event.key === "ArrowDown" || event.key === "ArrowUp") && !isOpen) {
            event.preventDefault();
            setIsOpen(true);
          }
        }}
      >
        {trigger ? (
          trigger.content
        ) : (
          <>
            {icon ? <span className="picker-icon">{icon}</span> : null}
            <span className="picker-label">{triggerText}</span>
            <ChevronIcon />
          </>
        )}
      </button>
      {menu ? createPortal(menu, document.body) : null}
    </>
  );
};
