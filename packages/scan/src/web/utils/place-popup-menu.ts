export interface PopupMenuPosition {
  left: number;
  top?: number;
  bottom?: number;
}

const VIEWPORT_MARGIN_PX = 8;

// A button in the top half of the screen (the island) opens its menu downward; one below (the toolbar), upward.
// `menuWidth` keeps a centered menu inside the window when the button is near an edge.
export const placePopupMenu = (buttonRect: DOMRect, gapPx: number, menuWidth = 0): PopupMenuPosition => {
  const half = menuWidth / 2 + VIEWPORT_MARGIN_PX;
  const center = buttonRect.left + buttonRect.width / 2;
  const left = menuWidth ? Math.min(Math.max(center, half), window.innerWidth - half) : center;
  return buttonRect.top < window.innerHeight / 2
    ? { left, top: buttonRect.bottom + gapPx }
    : { left, bottom: window.innerHeight - buttonRect.top + gapPx };
};
