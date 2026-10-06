import { type KeyboardEvent, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { ComposerOption, PickerDetail } from "@/components/composer/composer-types";
import { PICKER_MENU_GAP_PX, PICKER_METER_STEPS, PICKER_VIEWPORT_MARGIN_PX } from "./dialogs-constants";

interface DialogPickerProps {
  field: string;
  title: string;
  options: ComposerOption[];
  value: string;
  describe: (value: string) => PickerDetail;
  onChange: (value: string) => void;
}

interface MenuPlacement {
  left: number;
  top: number;
  side: "top" | "bottom";
}

const ChevronIcon = () => (
  <svg viewBox="0 0 24 24" width="12" height="12">
    <path d="m6 9 6 6 6-6"></path>
  </svg>
);

const CheckIcon = () => (
  <svg viewBox="0 0 24 24" width="14" height="14">
    <path d="M5 12.5 10 17 19 7"></path>
  </svg>
);

// The legacy picker for selects inside a modal <dialog>: the dialog sits in the top layer, so the menu has to live
// inside it (and be placed against it) to show above it.
export const DialogPicker = ({ field, title, options, value, describe, onChange }: DialogPickerProps) => {
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [host, setHost] = useState<HTMLDialogElement | null>(null);
  const [placement, setPlacement] = useState<MenuPlacement | null>(null);
  const [glideTop, setGlideTop] = useState<{ top: number; height: number } | null>(null);
  const isOpen = Boolean(host);
  const selected = options.find((option) => option.id === value);
  const selectedDetail = selected ? describe(selected.id) : {};

  const optionButtons = () => [...(menuRef.current?.querySelectorAll<HTMLButtonElement>(".picker-option") ?? [])];
  const focusOption = (index: number) => {
    const buttons = optionButtons();
    buttons[(index + buttons.length) % buttons.length]?.focus({ preventScroll: true });
  };
  const glideTo = (option: HTMLElement | null | undefined) => option && setGlideTop({ top: option.offsetTop, height: option.offsetHeight });
  const close = (returnFocus = false) => {
    setHost(null);
    setPlacement(null);
    setGlideTop(null);
    if (returnFocus) triggerRef.current?.focus();
  };
  const open = () => setHost(triggerRef.current?.closest("dialog") ?? null);
  const choose = (optionId: string) => {
    if (optionId !== value) onChange(optionId);
    close(true);
  };

  useLayoutEffect(() => {
    const trigger = triggerRef.current;
    const menu = menuRef.current;
    if (!host || !trigger || !menu || placement) return;
    const triggerRect = trigger.getBoundingClientRect();
    const hostRect = host.getBoundingClientRect();
    const fitsBelow = triggerRect.bottom + PICKER_MENU_GAP_PX + menu.offsetHeight <= window.innerHeight - PICKER_VIEWPORT_MARGIN_PX;
    const top = fitsBelow ? triggerRect.bottom + PICKER_MENU_GAP_PX : triggerRect.top - PICKER_MENU_GAP_PX - menu.offsetHeight;
    const left = Math.max(hostRect.left + PICKER_VIEWPORT_MARGIN_PX, Math.min(triggerRect.left, hostRect.right - PICKER_VIEWPORT_MARGIN_PX - menu.offsetWidth));
    setPlacement({ left: left - hostRect.left - host.clientLeft + host.scrollLeft, top: top - hostRect.top - host.clientTop + host.scrollTop, side: fitsBelow ? "bottom" : "top" });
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

  return (
    <>
      <select data-wss-field={field} hidden tabIndex={-1} value={value} onChange={(event) => onChange(event.target.value)}>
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
        onClick={() => (isOpen ? close() : open())}
        onKeyDown={(event) => {
          if ((event.key === "ArrowDown" || event.key === "ArrowUp") && !isOpen) {
            event.preventDefault();
            open();
          }
        }}
      >
        {selectedDetail.icon ? <span className="picker-icon">{selectedDetail.icon}</span> : null}
        <span className="picker-label">{selected?.label ?? ""}</span>
        <ChevronIcon />
      </button>
      {host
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
              <span className="picker-glide" aria-hidden="true" style={glideTop ? { top: `${glideTop.top}px`, height: `${glideTop.height}px`, opacity: "1" } : undefined}></span>
              <div className="picker-title">{title}</div>
              {options.map((option) => {
                const detail = describe(option.id);
                const isSelected = option.id === value;
                return (
                  <button type="button" key={option.id} className="picker-option" role="option" data-value={option.id} aria-selected={isSelected} onClick={() => choose(option.id)}>
                    {detail.icon && detail.menuIcon !== false ? <span className="picker-icon">{detail.icon}</span> : null}
                    <span className="picker-text">
                      <span className="picker-option-label">{option.label}</span>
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
            </div>,
            host,
          )
        : null}
    </>
  );
};
