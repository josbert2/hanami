import { HOVER_EDITOR_EASING, HOVER_EDITOR_SETTLE_MS } from "~web/constants";
import { parseTranslate, type TranslateOffset } from "./parse-translate";

const formatTranslate = (offset: TranslateOffset) => `${offset.x}px ${offset.y}px`;

// FLIP: measure, apply the layout change, measure again and animate each element from its old spot.
export const animateLayoutChange = (elements: Array<HTMLElement>, applyChange: () => void): Promise<void> => {
  const uniqueElements = Array.from(new Set(elements));
  const firstRects = new Map(uniqueElements.map((element) => [element, element.getBoundingClientRect()]));
  applyChange();

  const animations = uniqueElements
    .map((element) => {
      const firstRect = firstRects.get(element);
      if (!firstRect || !element.isConnected) return null;
      const lastRect = element.getBoundingClientRect();
      const deltaX = firstRect.left - lastRect.left;
      const deltaY = firstRect.top - lastRect.top;
      if (!deltaX && !deltaY) return null;
      const restingTranslate = parseTranslate(element.style.translate);
      return element.animate(
        [
          { translate: formatTranslate({ x: restingTranslate.x + deltaX, y: restingTranslate.y + deltaY }) },
          { translate: formatTranslate(restingTranslate) },
        ],
        { duration: HOVER_EDITOR_SETTLE_MS, easing: HOVER_EDITOR_EASING },
      );
    })
    .filter((animation): animation is Animation => animation !== null);

  return Promise.all(animations.map((animation) => animation.finished)).then(() => undefined);
};
