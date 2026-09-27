import {
  HOVER_EDITOR_EDGE_ZONE_MAX_PX,
  HOVER_EDITOR_EDGE_ZONE_MIN_PX,
  HOVER_EDITOR_EDGE_ZONE_RATIO,
} from "~web/constants";

export type MovePosition = "before" | "after" | "inside";

export interface MovePlan {
  target: HTMLElement;
  position: MovePosition;
  isHorizontal: boolean;
}

const LEAF_TAG_NAMES = new Set([
  "IMG",
  "INPUT",
  "TEXTAREA",
  "SELECT",
  "BR",
  "HR",
  "VIDEO",
  "AUDIO",
  "IFRAME",
  "CANVAS",
  "EMBED",
  "OBJECT",
  "PICTURE",
]);

export const isReorderableContainer = (container: Element) => {
  const display = getComputedStyle(container).display;
  return display.includes("flex") || display.includes("grid");
};

export const getVisualOrder = (children: Array<HTMLElement>) =>
  children
    .map((child, domIndex) => ({
      child,
      domIndex,
      order: Number.parseInt(getComputedStyle(child).order, 10) || 0,
    }))
    .sort((first, second) => first.order - second.order || first.domIndex - second.domIndex)
    .map((entry) => entry.child);

export const getElementChildren = (container: Element) =>
  Array.from(container.children).filter((child): child is HTMLElement => child instanceof HTMLElement);

const isHorizontalFlow = (container: Element | null) => {
  if (!container) return false;
  const containerStyle = getComputedStyle(container);
  return containerStyle.display.includes("flex") && containerStyle.flexDirection.startsWith("row");
};

const isPlaceableTarget = (element: Element, movingElement: HTMLElement): element is HTMLElement =>
  element instanceof HTMLElement &&
  element !== movingElement &&
  !movingElement.contains(element) &&
  element.id !== "react-scan-root" &&
  element !== document.documentElement &&
  element !== document.body;

export const findMoveTarget = (movingElement: HTMLElement, pointerX: number, pointerY: number): MovePlan | null => {
  const target = document
    .elementsFromPoint(pointerX, pointerY)
    .find((element): element is HTMLElement => isPlaceableTarget(element, movingElement));
  if (!target) return null;

  const rect = target.getBoundingClientRect();
  const edgeZone = Math.min(
    HOVER_EDITOR_EDGE_ZONE_MAX_PX,
    Math.max(HOVER_EDITOR_EDGE_ZONE_MIN_PX, Math.min(rect.width, rect.height) * HOVER_EDITOR_EDGE_ZONE_RATIO),
  );
  const isInInnerArea =
    pointerX > rect.left + edgeZone &&
    pointerX < rect.right - edgeZone &&
    pointerY > rect.top + edgeZone &&
    pointerY < rect.bottom - edgeZone;

  if (isInInnerArea && !LEAF_TAG_NAMES.has(target.tagName)) {
    return { target, position: "inside", isHorizontal: isHorizontalFlow(target) };
  }

  const isHorizontal = isHorizontalFlow(target.parentElement);
  const isBefore = isHorizontal ? pointerX < rect.left + rect.width / 2 : pointerY < rect.top + rect.height / 2;
  return { target, position: isBefore ? "before" : "after", isHorizontal };
};
