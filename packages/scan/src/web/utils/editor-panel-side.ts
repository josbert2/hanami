import { signalWidget } from "~web/state";
import type { Corner } from "~web/widget/types";

let cornerBeforeEditing: Corner | null = null;

// The editor panel docks on the half of the screen away from the selected element, so it never covers it.
export const moveEditorPanelAwayFrom = (element: Element, pointerX?: number) => {
  const rect = element.getBoundingClientRect();
  const referenceX = pointerX ?? rect.left + rect.width / 2;
  const isElementOnLeft = referenceX < window.innerWidth / 2;
  const currentCorner = signalWidget.peek().corner;
  cornerBeforeEditing ??= currentCorner;
  const verticalSide = currentCorner.startsWith("top") ? "top" : "bottom";
  const nextCorner: Corner = `${verticalSide}-${isElementOnLeft ? "right" : "left"}`;
  const widgetConfig = signalWidget.peek();
  // The editor opens at full height on either side; the widget bounds it to the safe area.
  signalWidget.value = {
    ...widgetConfig,
    corner: nextCorner,
    lastDimensions: { ...widgetConfig.lastDimensions, height: window.innerHeight },
  };
};

export const restoreEditorPanelSide = () => {
  if (!cornerBeforeEditing) return;
  if (signalWidget.peek().corner !== cornerBeforeEditing) {
    signalWidget.value = { ...signalWidget.peek(), corner: cornerBeforeEditing };
  }
  cornerBeforeEditing = null;
};
