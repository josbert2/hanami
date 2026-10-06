import { type KeyboardEvent, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { PICKER_MENU_GAP_PX, PICKER_VIEWPORT_MARGIN_PX } from "./knowledge-constants";
import { CheckIcon, ChevronIcon } from "./knowledge-icons";

interface PickerOption {
  id: string;
  label: string;
}

interface KnowledgePickerProps {
  id: string;
  title: string;
  options: PickerOption[];
  value: string;
  onChange: (value: string) => void;
}

interface MenuPlacement {
  left: number;
  top: number;
  side: "top" | "bottom";
}

// The legacy picker (picker.js) over a hidden <select>, with its menu in <body> like the legacy one outside dialogs.
export const KnowledgePicker = ({ id, title, options, value, onChange }: KnowledgePickerProps) => {
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [placement, setPlacement] = useState<MenuPlacement | null>(null);
  const [glide, setGlide] = useState<{ top: number; height: number } | null>(null);
  const selected = options.find((option) => option.id === value);

  const optionButtons = () => [...(menuRef.current?.querySelectorAll<HTMLButtonElement>(".picker-option") ?? [])];
  const focusOption = (index: number) => {
    const buttons = optionButtons();
    buttons[(index + buttons.length) % buttons.length]?.focus({ preventScroll: true });
  };
  const close = (returnFocus = false) => {
    setIsOpen(false);
    setPlacement(null);
    setGlide(null);
    if (returnFocus) triggerRef.current?.focus();
  };
  const choose = (optionId: string) => {
    if (optionId !== value) onChange(optionId);
    close(true);
  };

  // Opens below the trigger when it fits, otherwise above.
  useLayoutEffect(() => {
    const trigger = triggerRef.current;
    const menu = menuRef.current;
    if (!isOpen || !trigger || !menu || placement) return;
    const triggerRect = trigger.getBoundingClientRect();
    const fitsBelow = triggerRect.bottom + PICKER_MENU_GAP_PX + menu.offsetHeight <= window.innerHeight - PICKER_VIEWPORT_MARGIN_PX;
    const top = fitsBelow ? triggerRect.bottom + PICKER_MENU_GAP_PX : triggerRect.top - PICKER_MENU_GAP_PX - menu.offsetHeight;
    const left = Math.max(PICKER_VIEWPORT_MARGIN_PX, Math.min(triggerRect.left, window.innerWidth - PICKER_VIEWPORT_MARGIN_PX - menu.offsetWidth));
    setPlacement({ left: left + window.scrollX, top: top + window.scrollY, side: fitsBelow ? "bottom" : "top" });
    focusOption(Math.max(0, options.findIndex((option) => option.id === value)));
  });

  useEffect(() => {
    if (!isOpen) return;
    const onPointerDown = (event: PointerEvent) => {
      if (event.target instanceof Node && (menuRef.current?.contains(event.target) || triggerRef.current?.contains(event.target))) return;
      close();
    };
    const onResize = () => close();
    const onScroll = (event: Event) => {
      if (!(event.target instanceof Node && menuRef.current?.contains(event.target))) close();
    };
    document.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("resize", onResize);
    document.addEventListener("scroll", onScroll, true);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("resize", onResize);
      document.removeEventListener("scroll", onScroll, true);
    };
  }, [isOpen]);

  const onMenuKeyDown = (event: KeyboardEvent) => {
    const current = optionButtons().findIndex((button) => button === document.activeElement);
    if (event.key === "ArrowDown") focusOption(current + 1);
    else if (event.key === "ArrowUp") focusOption(current - 1);
    else if (event.key === "Home") focusOption(0);
    else if (event.key === "End") focusOption(optionButtons().length - 1);
    else if (event.key === "Escape") close(true);
    else if (event.key === "Tab") close();
    else return;
    event.preventDefault();
    event.stopPropagation();
  };
  const glideTo = (option: HTMLElement | null | undefined) => option && setGlide({ top: option.offsetTop, height: option.offsetHeight });

  return (
    <>
      <select id={id} hidden tabIndex={-1} value={value} onChange={(event) => onChange(event.target.value)}>
        {options.map((option) => (
          <option key={option.id} value={option.id}>
            {option.label}
          </option>
        ))}
      </select>
      <button
        type="button"
        className="picker-trigger"
        ref={triggerRef}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-label={title}
        onClick={() => (isOpen ? close() : setIsOpen(true))}
        onKeyDown={(event) => {
          if ((event.key === "ArrowDown" || event.key === "ArrowUp") && !isOpen) {
            event.preventDefault();
            setIsOpen(true);
          }
        }}
      >
        <span className="picker-label">{selected?.label ?? ""}</span>
        <ChevronIcon />
      </button>
      {isOpen
        ? createPortal(
            <div
              className="picker-menu"
              role="listbox"
              ref={menuRef}
              data-side={placement?.side}
              style={{ left: `${placement?.left ?? 0}px`, top: `${placement?.top ?? 0}px` }}
              onKeyDown={onMenuKeyDown}
              onMouseOver={(event) => event.target instanceof Element && glideTo(event.target.closest<HTMLElement>(".picker-option"))}
              onFocus={(event) => glideTo(event.target.closest<HTMLElement>(".picker-option"))}
              onMouseLeave={() => glideTo(menuRef.current?.querySelector<HTMLElement>(".picker-option:focus") ?? menuRef.current?.querySelector<HTMLElement>('[aria-selected="true"]'))}
            >
              <span className="picker-glide" aria-hidden="true" style={glide ? { top: `${glide.top}px`, height: `${glide.height}px`, opacity: "1" } : undefined}></span>
              <div className="picker-title">{title}</div>
              {options.map((option) => {
                const isSelected = option.id === value;
                return (
                  <button type="button" key={option.id} className="picker-option" role="option" data-value={option.id} aria-selected={isSelected} onClick={() => choose(option.id)}>
                    <span className="picker-text">
                      <span className="picker-option-label">{option.label}</span>
                    </span>
                    <span className="picker-check">{isSelected ? <CheckIcon /> : null}</span>
                  </button>
                );
              })}
            </div>,
            document.body,
          )
        : null}
    </>
  );
};
