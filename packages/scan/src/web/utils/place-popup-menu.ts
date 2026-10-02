export interface PopupMenuPosition {
  left: number;
  top?: number;
  bottom?: number;
}

// A button in the top half of the screen (the island) opens its menu downward; one below (the toolbar), upward.
export const placePopupMenu = (buttonRect: DOMRect, gapPx: number): PopupMenuPosition => {
  const left = buttonRect.left + buttonRect.width / 2;
  return buttonRect.top < window.innerHeight / 2
    ? { left, top: buttonRect.bottom + gapPx }
    : { left, bottom: window.innerHeight - buttonRect.top + gapPx };
};
