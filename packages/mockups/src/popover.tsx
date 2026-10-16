import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type FocusEvent, type ReactNode, type RefObject } from "react";
import { createPortal } from "react-dom";
import { POPOVER_GAP_PX, VIEWPORT_MARGIN_PX } from "./constants";

export interface PopoverControl {
  isOpen: boolean;
  panelId: string;
  triggerRef: RefObject<HTMLButtonElement | null>;
  open: () => void;
  toggle: () => void;
  close: (shouldRefocus?: boolean) => void;
}

interface PopoverPosition {
  style: CSSProperties;
  side: "top" | "bottom";
}

interface PopoverProps {
  control: PopoverControl;
  label: string;
  side?: "top" | "bottom";
  align?: "start" | "end";
  className?: string;
  children: ReactNode;
}

export const usePopover = (): PopoverControl => {
  const [isOpen, setIsOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelId = useId();
  const open = useCallback(() => setIsOpen(true), []);
  const toggle = useCallback(() => setIsOpen((value) => !value), []);
  const close = useCallback((shouldRefocus = true) => {
    setIsOpen(false);
    if (shouldRefocus) triggerRef.current?.focus();
  }, []);
  return { isOpen, panelId, triggerRef, open, toggle, close };
};

const UNPLACED_STYLE: CSSProperties = { top: 0, left: 0, opacity: 0 };

// Portalled to <body> with fixed coordinates: the floating panels scroll and some are transformed, which would clip or
// misplace an absolutely positioned menu. It flips to the other side when the preferred one has no room.
export const Popover = ({ control, label, side = "bottom", align = "start", className, children }: PopoverProps) => {
  const { isOpen, triggerRef, close, panelId } = control;
  const panelRef = useRef<HTMLDivElement>(null);
  const naturalHeightRef = useRef(0);
  const [position, setPosition] = useState<PopoverPosition | null>(null);

  useLayoutEffect(() => {
    if (!isOpen) return;
    naturalHeightRef.current = panelRef.current?.scrollHeight ?? 0;
    const place = () => {
      const panel = panelRef.current;
      const anchor = triggerRef.current?.getBoundingClientRect();
      if (!panel || !anchor) return;
      const roomBelow = window.innerHeight - anchor.bottom - POPOVER_GAP_PX - VIEWPORT_MARGIN_PX;
      const roomAbove = anchor.top - POPOVER_GAP_PX - VIEWPORT_MARGIN_PX;
      const preferredRoom = side === "top" ? roomAbove : roomBelow;
      const otherRoom = side === "top" ? roomBelow : roomAbove;
      const finalSide = preferredRoom >= naturalHeightRef.current || preferredRoom >= otherRoom ? side : side === "top" ? "bottom" : "top";
      const width = panel.offsetWidth;
      const preferredLeft = align === "start" ? anchor.left : anchor.right - width;
      const left = Math.max(VIEWPORT_MARGIN_PX, Math.min(preferredLeft, window.innerWidth - width - VIEWPORT_MARGIN_PX));
      const style: CSSProperties =
        finalSide === "top" ? { left, bottom: window.innerHeight - anchor.top + POPOVER_GAP_PX, maxHeight: roomAbove } : { left, top: anchor.bottom + POPOVER_GAP_PX, maxHeight: roomBelow };
      setPosition({ style, side: finalSide });
    };
    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
      setPosition(null);
    };
  }, [isOpen, side, align, triggerRef]);

  useEffect(() => {
    if (!isOpen) return;
    const panel = panelRef.current;
    const firstFocus = panel?.querySelector<HTMLElement>("[data-autofocus]") ?? panel;
    firstFocus?.focus({ preventScroll: true });
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target;
      if (!(target instanceof Node) || panelRef.current?.contains(target) || triggerRef.current?.contains(target)) return;
      close(false);
    };
    // Capture phase, so the app's own Escape (which closes whole sheets) doesn't also fire.
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.stopPropagation();
      close(true);
    };
    // A click inside the mockup's iframe never reaches this document; the window losing focus is the only signal.
    const onWindowBlur = () => close(false);
    document.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("keydown", onKeyDown, true);
    window.addEventListener("blur", onWindowBlur);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown, true);
      window.removeEventListener("blur", onWindowBlur);
    };
  }, [isOpen, close, triggerRef]);

  const onBlur = (event: FocusEvent<HTMLDivElement>) => {
    const next = event.relatedTarget;
    if (!(next instanceof Node) || panelRef.current?.contains(next) || triggerRef.current?.contains(next)) return;
    close(false);
  };

  if (!isOpen) return null;
  return createPortal(
    <div
      ref={panelRef}
      id={panelId}
      role="dialog"
      aria-label={label}
      tabIndex={-1}
      className={className ? `popover ${className}` : "popover"}
      data-side={position?.side ?? side}
      data-align={align}
      style={position?.style ?? UNPLACED_STYLE}
      onBlur={onBlur}
    >
      {children}
    </div>,
    document.body,
  );
};
