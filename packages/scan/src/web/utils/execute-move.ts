import { animateLayoutChange } from "./animate-layout-change";
import { type MovePlan, getElementChildren, getVisualOrder, isReorderableContainer } from "./find-move-target";
import type { TranslateOffset } from "./parse-translate";
import { applyStyleEdit, moveElement } from "./style-edits";

export const executeMove = (
  movingElement: HTMLElement,
  movePlan: MovePlan | null,
  restingTranslate: TranslateOffset,
): Promise<void> => {
  const restoreTranslate = () => {
    movingElement.style.translate = `${restingTranslate.x}px ${restingTranslate.y}px`;
  };
  if (!movePlan) return animateLayoutChange([movingElement], restoreTranslate);

  const currentParent = movingElement.parentElement;
  const isSiblingReorder =
    movePlan.position !== "inside" &&
    currentParent !== null &&
    movePlan.target.parentElement === currentParent &&
    isReorderableContainer(currentParent);

  if (isSiblingReorder && currentParent) {
    const siblings = getElementChildren(currentParent);
    const sequence = getVisualOrder(siblings).filter((sibling) => sibling !== movingElement);
    sequence.splice(sequence.indexOf(movePlan.target) + (movePlan.position === "before" ? 0 : 1), 0, movingElement);
    return animateLayoutChange(siblings, () => {
      sequence.forEach((sibling, index) => applyStyleEdit(sibling, "order", String(index)));
      restoreTranslate();
    });
  }

  const destinationParent = movePlan.position === "inside" ? movePlan.target : movePlan.target.parentElement;
  const affectedElements = [
    movingElement,
    ...(currentParent ? getElementChildren(currentParent) : []),
    ...(destinationParent ? getElementChildren(destinationParent) : []),
  ];
  return animateLayoutChange(affectedElements, () => {
    moveElement(movingElement, movePlan);
    restoreTranslate();
  });
};
