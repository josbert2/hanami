import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { PICKER_MENU_GAP_PX, PICKER_METER_STEPS, PICKER_VIEWPORT_MARGIN_PX } from "./composer-constants";
import { CheckIcon, ChevronIcon } from "./composer-icons";
import type { ComposerOption, PickerDetail } from "./composer-types";

interface PickerSelectProps {
  id: string;
  label: string;
  title: string;
  options: ComposerOption[];
  value: string;
  describe: (value: string) => PickerDetail;
  onChange: (value: string) => void;
  isIconOnly?: boolean;
  tone?: string;
}

interface MenuPlacement {
  left: number;
  top: number;
  side: "top" | "bottom";
}

interface GlideBox {
  top: number;
  height: number;
}

// The legacy picker: a hidden native <select> (still the value holder) plus a glass popover with icon, text and check.
export const PickerSelect = ({ id, label, title, options, value, describe, onChange, isIconOnly, tone }: PickerSelectProps) => {
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [placement, setPlacement] = useState<MenuPlacement | null>(null);
  const [glide, setGlide] = useState<GlideBox | null>(null);
  const selected = options.find((option) => option.id === value);
  const selectedDetail = selected ? describe(selected.id) : {};

  const optionButtons = () => [...(menuRef.current?.querySelectorAll<HTMLButtonElement>(".picker-option") ?? [])];
  const focusOption = (index: number) => {
    const buttons = optionButtons();
    buttons[(index + buttons.length) % buttons.length]?.focus({ preventScroll: true });
  };
  const glideTo = (option: HTMLElement | null | undefined) => {
    if (option) setGlide({ top: option.offsetTop, height: option.offsetHeight });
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

  // Opens below the trigger when it fits, otherwise above (the composer lives at the bottom of the window).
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, placement]);

  useEffect(() => {
    if (!isOpen) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!(event.target instanceof Node)) return;
      if (menuRef.current?.contains(event.target) || triggerRef.current?.contains(event.target)) return;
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

  const onMenuKeyDown = (event: React.KeyboardEvent) => {
    const buttons = optionButtons();
    const current = buttons.findIndex((button) => button === document.activeElement);
    if (event.key === "ArrowDown") focusOption(current + 1);
    else if (event.key === "ArrowUp") focusOption(current - 1);
    else if (event.key === "Home") focusOption(0);
    else if (event.key === "End") focusOption(buttons.length - 1);
    else if (event.key === "Escape") close(true);
    else if (event.key === "Tab") close();
    else return;
    event.preventDefault();
    event.stopPropagation();
  };

  const menu = isOpen ? (
    <div
      className="picker-menu"
      role="listbox"
      ref={menuRef}
      data-side={placement?.side}
      style={{ left: placement?.left ?? 0, top: placement?.top ?? 0 }}
      onKeyDown={onMenuKeyDown}
      onMouseOver={(event) => event.target instanceof Element && glideTo(event.target.closest<HTMLElement>(".picker-option"))}
      onFocus={(event) => glideTo(event.target.closest<HTMLElement>(".picker-option"))}
      onMouseLeave={() => glideTo(menuRef.current?.querySelector<HTMLElement>(".picker-option:focus") ?? menuRef.current?.querySelector<HTMLElement>('[aria-selected="true"]'))}
    >
      <span className="picker-glide" aria-hidden="true" style={glide ? { top: `${glide.top}px`, height: `${glide.height}px`, opacity: "1" } : undefined}></span>
      <div className="picker-title">{title}</div>
      {options.map((option) => {
        const detail = describe(option.id);
        const isSelected = option.id === value;
        return (
          <button type="button" key={option.id} className="picker-option" role="option" data-value={option.id} aria-selected={isSelected} onClick={() => choose(option.id)}>
            {detail.icon && detail.menuIcon !== false ? <span className="picker-icon">{detail.icon}</span> : null}
            <span className="picker-text">
              <span className="picker-option-label">
                {option.label}
                {detail.badge ? <span className="ml-[6px] rounded-[5px] bg-[rgba(110,231,160,0.14)] px-[5px] py-[1px] text-[10.5px] font-medium text-[#7ee2a8]">{detail.badge}</span> : null}
              </span>
              {detail.description ? <span className="picker-description">{detail.description}</span> : null}
            </span>
            {detail.meter ? (
              <span className="picker-meter" aria-hidden="true">
                {PICKER_METER_STEPS.map((step) => (
                  <i key={step} className={step <= (detail.meter ?? 0) ? "on" : ""}></i>
                ))}
              </span>
            ) : null}
            <span className="picker-check">{isSelected ? <CheckIcon /> : null}</span>
          </button>
        );
      })}
    </div>
  ) : null;

  return (
    <label className="select">
      <span className="visually-hidden">{label}</span>
      <select id={id} hidden tabIndex={-1} value={value} onChange={(event) => onChange(event.target.value)}>
        {options.map((option) => (
          <option key={option.id} value={option.id}>
            {option.label}
          </option>
        ))}
      </select>
      <button
        type="button"
        className={tone ? `picker-trigger is-${tone}` : "picker-trigger"}
        ref={triggerRef}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-label={label}
        onClick={(event) => {
          event.preventDefault();
          if (isOpen) close();
          else setIsOpen(true);
        }}
        onKeyDown={(event) => {
          if ((event.key === "ArrowDown" || event.key === "ArrowUp") && !isOpen) {
            event.preventDefault();
            setIsOpen(true);
          }
        }}
      >
        {selectedDetail.icon ? <span className="picker-icon">{selectedDetail.icon}</span> : null}
        {isIconOnly ? null : <span className="picker-label">{selected?.label ?? ""}</span>}
        <ChevronIcon />
      </button>
      {menu ? createPortal(menu, document.body) : null}
    </label>
  );
};
