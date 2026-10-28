import { useSignal } from "@preact/signals";
import { useEffect, useRef } from "preact/hooks";
import { Icon } from "~web/components/icon";
import {
  COPY_FEEDBACK_DURATION_MS,
  HOVER_EDITOR_BUBBLE_GAP_PX,
  HOVER_EDITOR_BUBBLE_SIZE_PX,
  HOVER_EDITOR_CONTROLS_REVEAL_MARGIN_PX,
  HOVER_EDITOR_IDLE_GUIDES_OPACITY,
  HOVER_EDITOR_LOCKED_HINT_MS,
  HOVER_EDITOR_DROP_LINE_PX,
  HOVER_EDITOR_MOVING_OPACITY,
  HOVER_EDITOR_EASING,
  HOVER_EDITOR_FADE_IN_MS,
  HOVER_EDITOR_GLIDE_MS,
  HOVER_EDITOR_GUIDE_COLOR,
  HOVER_EDITOR_OUTLINE_COLOR,
  HOVER_EDITOR_SIDE_TOOLBAR_WIDTH_PX,
  HOVER_EDITOR_TAB_BELOW_MAX_HEIGHT_PX,
  HOVER_EDITOR_TAB_HEIGHT_PX,
  HOVER_EDITOR_TOOLBAR_GAP_PX,
  HOVER_EDITOR_TOOLBAR_HEIGHT_PX,
  HOVER_EDITOR_WHEEL_STEP_PX,
} from "~web/constants";
import {
  editorCommands,
  signalEditorTab,
  signalEditorTarget,
  signalIsEditorLocked,
  signalIsElementPinned,
  signalIsInspectPaused,
  signalIsPlaying,
  signalSaveComponentTarget,
  signalWidgetViews,
} from "~web/state";
import { moveEditorPanelAwayFrom } from "~web/utils/editor-panel-side";
import { exportElementHtml } from "~web/utils/export-element-html";
import { cn } from "~web/utils/helpers";
import { getCleanOuterHtml, getElementContext } from "~web/utils/format-style-edits";
import { getAppliedStyles } from "~web/utils/get-applied-styles";
import { describeElement } from "~web/utils/describe-element";
import { executeMove } from "~web/utils/execute-move";
import { type MovePlan, findMoveTarget } from "~web/utils/find-move-target";
import { parseTranslate } from "~web/utils/parse-translate";
import type { ElementTemplate } from "~web/utils/element-templates";
import {
  type InsertSide,
  applyStyleEdit,
  duplicateElement,
  insertElement,
} from "~web/utils/style-edits";
import { DockButton, DockDivider } from "./dock-button";
import { closeEditorView } from "./editor-view";
import { InsertMenu } from "./insert-menu";
import { StylePanel, getPanelPosition } from "./style-panel";

interface HoveredBox {
  top: number;
  left: number;
  width: number;
  height: number;
}

interface DropIndicator {
  top: number;
  left: number;
  width: number;
  height: number;
  label: string;
  isBox: boolean;
}

interface OpenInsertMenu {
  side: InsertSide;
  anchorX: number;
  anchorY: number;
}

interface HoverAction {
  id: HoverActionId;
  icon: string;
  title: string;
}

interface ToolbarFeedback {
  message: string;
  isError: boolean;
}

interface CopyOption {
  id: CopyOptionId;
  label: string;
}

type HoverActionId = "duplicate" | "edit" | "export" | "delete";

type CopyOptionId = "selector" | "html" | "css";

const HOVER_ACTIONS: Array<HoverAction> = [
  { id: "duplicate", icon: "icon-duplicate", title: "Duplicar" },
  { id: "edit", icon: "icon-pencil", title: "Editar" },
  { id: "export", icon: "icon-external-link", title: "Abrir como HTML" },
  { id: "delete", icon: "icon-trash", title: "Eliminar" },
];

const HOVER_ACTION_HINTS: Partial<Record<HoverActionId, string>> = { delete: "Se puede restablecer" };

const COPY_OPTIONS: Array<CopyOption> = [
  { id: "selector", label: "Selector CSS" },
  { id: "html", label: "HTML" },
  { id: "css", label: "CSS aplicado" },
];

const getCopyText = (element: HTMLElement, copyOptionId: CopyOptionId) => {
  if (copyOptionId === "selector") return getElementContext(element).selector;
  if (copyOptionId === "html") return getCleanOuterHtml(element);
  const { selector } = getElementContext(element);
  const declarations = getAppliedStyles(element)
    .declarations.map((declaration) => `  ${declaration.property}: ${declaration.value};`)
    .join("\n");
  return `${selector} {\n${declarations}\n}`;
};

// Agentation renders its popup and markers in the page's light DOM; they are tools, not page content.
const TOOLING_SELECTOR = "[data-agentation-portal], [data-annotation-popup], [data-annotation-marker]";

const isPageElement = (element: Element | null): element is Element =>
  Boolean(element) &&
  element?.id !== "react-scan-root" &&
  element !== document.documentElement &&
  element !== document.body &&
  !element?.closest(TOOLING_SELECTOR);

const glideTransition = ["top", "left", "width", "height"]
  .map((property) => `${property} ${HOVER_EDITOR_GLIDE_MS}ms ${HOVER_EDITOR_EASING}`)
  .join(", ");

const MOVE_POSITION_LABELS: Record<MovePlan["position"], string> = {
  before: "antes de",
  after: "después de",
  inside: "dentro de",
};

const toDropIndicator = (movePlan: MovePlan): DropIndicator => {
  const targetRect = movePlan.target.getBoundingClientRect();
  const label = `→ ${MOVE_POSITION_LABELS[movePlan.position]} ${describeElement(movePlan.target)}`;
  if (movePlan.position === "inside") {
    return {
      top: targetRect.top,
      left: targetRect.left,
      width: targetRect.width,
      height: targetRect.height,
      label,
      isBox: true,
    };
  }
  const halfLine = HOVER_EDITOR_DROP_LINE_PX / 2;
  const isBefore = movePlan.position === "before";
  if (movePlan.isHorizontal) {
    const lineX = isBefore ? targetRect.left : targetRect.right;
    return {
      top: targetRect.top,
      left: lineX - halfLine,
      width: HOVER_EDITOR_DROP_LINE_PX,
      height: targetRect.height,
      label,
      isBox: false,
    };
  }
  const lineY = isBefore ? targetRect.top : targetRect.bottom;
  return {
    top: lineY - halfLine,
    left: targetRect.left,
    width: targetRect.width,
    height: HOVER_EDITOR_DROP_LINE_PX,
    label,
    isBox: false,
  };
};

const guideBorder = `1px dashed ${HOVER_EDITOR_GUIDE_COLOR}`;

const INSERT_SIDE_TITLES: Record<InsertSide, string> = {
  top: "Agregar arriba",
  right: "Agregar a la derecha",
  bottom: "Agregar abajo",
  left: "Agregar a la izquierda",
};

const EDGE_THICKNESS_PX = 2;

const getBubbleCenter = (box: HoveredBox, insertSide: InsertSide) => {
  const centerX = box.left + box.width / 2;
  const centerY = box.top + box.height / 2;
  if (insertSide === "top") return { x: centerX, y: box.top };
  if (insertSide === "bottom") return { x: centerX, y: box.top + box.height };
  if (insertSide === "left") return { x: box.left, y: centerY };
  return { x: box.left + box.width, y: centerY };
};

// Only the edge the pointer is closest to offers "+": four bubbles at once crowded small elements and their labels.
const getNearestSide = (box: HoveredBox, pointerX: number, pointerY: number): InsertSide => {
  const distances: Array<[InsertSide, number]> = [
    ["top", Math.abs(pointerY - box.top)],
    ["bottom", Math.abs(pointerY - (box.top + box.height))],
    ["left", Math.abs(pointerX - box.left)],
    ["right", Math.abs(pointerX - (box.left + box.width))],
  ];
  return distances.reduce((nearest, candidate) => (candidate[1] < nearest[1] ? candidate : nearest))[0];
};

const getEdgeStyle = (box: HoveredBox, insertSide: InsertSide) => {
  if (insertSide === "top") return { top: box.top - EDGE_THICKNESS_PX, left: box.left, width: box.width, height: EDGE_THICKNESS_PX };
  if (insertSide === "bottom") return { top: box.top + box.height, left: box.left, width: box.width, height: EDGE_THICKNESS_PX };
  if (insertSide === "left") return { top: box.top, left: box.left - EDGE_THICKNESS_PX, width: EDGE_THICKNESS_PX, height: box.height };
  return { top: box.top, left: box.left + box.width, width: EDGE_THICKNESS_PX, height: box.height };
};

const TYPING_TAG_NAMES = new Set(["INPUT", "TEXTAREA", "SELECT"]);

// Focus inside the lens overlay reports the shadow host as document.activeElement, so look inside it.
const readFocusedElement = (element: Element | null): Element | null =>
  element?.shadowRoot?.activeElement ? readFocusedElement(element.shadowRoot.activeElement) : element;

const isTypingTarget = (element: Element | null) => {
  const focusedElement = readFocusedElement(element);
  return (
    focusedElement instanceof HTMLElement &&
    (focusedElement.isContentEditable || TYPING_TAG_NAMES.has(focusedElement.tagName))
  );
};

const CURRENT_ELEMENT_ATTRIBUTE = "data-react-scan-current";
const CONTROLS_ATTRIBUTE = "data-hover-editor-controls";

const hasOwnText = (element: Element) =>
  Array.from(element.childNodes).some(
    (childNode) => childNode.nodeType === Node.TEXT_NODE && Boolean(childNode.textContent?.trim()),
  );

const markCurrentElement = (element: Element) => {
  element.setAttribute(CURRENT_ELEMENT_ATTRIBUTE, "");
  if (element instanceof HTMLElement && hasOwnText(element) && !element.isContentEditable) {
    element.contentEditable = "true";
    element.setAttribute(CURRENT_ELEMENT_ATTRIBUTE, "editable");
  }
};

const unmarkCurrentElement = (element: Element | null) => {
  if (!element) return;
  if (
    element instanceof HTMLElement &&
    element.getAttribute(CURRENT_ELEMENT_ATTRIBUTE) === "editable"
  ) {
    element.removeAttribute("contenteditable");
  }
  element.removeAttribute(CURRENT_ELEMENT_ATTRIBUTE);
};

const isSameBox = (previousBox: HoveredBox | null, nextBox: HoveredBox | null) =>
  previousBox === nextBox ||
  (previousBox !== null &&
    nextBox !== null &&
    previousBox.top === nextBox.top &&
    previousBox.left === nextBox.left &&
    previousBox.width === nextBox.width &&
    previousBox.height === nextBox.height);

export const HoverEditor = () => {
  const hoveredBox = useSignal<HoveredBox | null>(null);
  const refHoveredElement = useRef<Element | null>(null);
  const refElementUnderPointer = useRef<Element | null>(null);
  const refIsMoving = useRef(false);
  const refLastPointerX = useRef<number | null>(null);
  const refWheelDelta = useRef(0);
  const refMovePlan = useRef<MovePlan | null>(null);
  const isPinned = signalIsElementPinned;

  const pinElement = () => {
    signalIsElementPinned.value = true;
    const hoveredElement = refHoveredElement.current;
    const rect = hoveredElement?.getBoundingClientRect();
    if (hoveredElement && rect) {
      signalEditorTarget.value = {
        element: hoveredElement,
        box: { top: rect.top, left: rect.left, width: rect.width, height: rect.height },
      };
    }
    if (hoveredElement) moveEditorPanelAwayFrom(hoveredElement, refLastPointerX.current ?? undefined);
    signalWidgetViews.value = { view: "editor" };
  };

  useEffect(
    () => () => {
      closeEditorView();
      signalIsInspectPaused.value = false;
    },
    [],
  );

  useEffect(() => {
    editorCommands.selectElement = (element: Element) => {
      refElementUnderPointer.current = element;
      setHoveredElement(element);
      pinElement();
    };
    return () => {
      editorCommands.selectElement = () => {};
    };
  }, []);

  const runHoverAction = (hoverActionId: HoverActionId) => {
    const hoveredElement = refHoveredElement.current;
    if (!(hoveredElement instanceof HTMLElement)) return;
    if (hoverActionId === "duplicate") duplicateElement(hoveredElement);
    else if (hoverActionId === "export") exportElementHtml(hoveredElement);
    else if (hoverActionId === "delete") applyStyleEdit(hoveredElement, "display", "none");
    else {
      signalEditorTab.value = "design";
      pinElement();
    }
  };

  const openAskAi = () => {
    signalEditorTab.value = "chat";
    pinElement();
  };

  const copyFromToolbar = (copyOptionId: CopyOptionId) => {
    const hoveredElement = refHoveredElement.current;
    isCopyMenuOpen.value = false;
    if (!(hoveredElement instanceof HTMLElement)) return;
    navigator.clipboard.writeText(getCopyText(hoveredElement, copyOptionId)).then(
      () => {
        toolbarFeedback.value = { message: "Copiado", isError: false };
      },
      () => {
        toolbarFeedback.value = { message: "No se pudo copiar", isError: true };
      },
    );
    setTimeout(() => {
      toolbarFeedback.value = null;
    }, COPY_FEEDBACK_DURATION_MS * 2);
  };
  const isPaused = signalIsInspectPaused;
  const openInsertMenu = useSignal<OpenInsertMenu | null>(null);
  const isCopyMenuOpen = useSignal(false);
  const toolbarFeedback = useSignal<ToolbarFeedback | null>(null);
  const touchedSide = useSignal<InsertSide | null>(null);
  const isGliding = useSignal(false);
  const dropIndicator = useSignal<DropIndicator | null>(null);
  const inspectedElement = useSignal<Element | null>(null);
  const refGlideTimeout = useRef(0);
  const isPointerNearControls = useSignal(true);
  const isLockedHintVisible = useSignal(false);
  const refLockedHintTimeout = useRef(0);
  const flashLockedHint = () => {
    isLockedHintVisible.value = true;
    window.clearTimeout(refLockedHintTimeout.current);
    refLockedHintTimeout.current = window.setTimeout(() => {
      isLockedHintVisible.value = false;
    }, HOVER_EDITOR_LOCKED_HINT_MS);
  };

  const setHoveredElement = (nextElement: Element) => {
    if (nextElement === refHoveredElement.current) return;
    unmarkCurrentElement(refHoveredElement.current);
    markCurrentElement(nextElement);
    refHoveredElement.current = nextElement;
    inspectedElement.value = nextElement;
    isGliding.value = hoveredBox.peek() !== null;
    window.clearTimeout(refGlideTimeout.current);
    refGlideTimeout.current = window.setTimeout(() => {
      isGliding.value = false;
    }, HOVER_EDITOR_GLIDE_MS);
  };

  const navigateTo = (nextElement: Element) => {
    isPaused.value = true;
    setHoveredElement(nextElement);
  };

  useEffect(() => () => window.clearTimeout(refGlideTimeout.current), []);

  useEffect(() => () => unmarkCurrentElement(refHoveredElement.current), []);

  useEffect(() => {
    const handlePointerMove = (event: PointerEvent) => {
      refLastPointerX.current = event.clientX;
      const currentBox = hoveredBox.peek();
      const isOverControls = event
        .composedPath()
        .some((pathTarget) => pathTarget instanceof Element && pathTarget.hasAttribute(CONTROLS_ATTRIBUTE));
      if (isOverControls) {
        isPointerNearControls.value = true;
      } else if (currentBox) {
        const revealMargin = HOVER_EDITOR_CONTROLS_REVEAL_MARGIN_PX;
        isPointerNearControls.value =
          event.clientX >= currentBox.left - revealMargin &&
          event.clientX <= currentBox.left + currentBox.width + revealMargin &&
          event.clientY >= currentBox.top - revealMargin &&
          event.clientY <= currentBox.top + currentBox.height + revealMargin;
        if (isPointerNearControls.peek() && !openInsertMenu.peek()) {
          touchedSide.value = getNearestSide(currentBox, event.clientX, event.clientY);
        }
      }
      if (refIsMoving.current || isPinned.peek() || isPaused.peek() || openInsertMenu.peek())
        return;
      const elementUnderPointer = document.elementFromPoint(event.clientX, event.clientY);
      if (!isPageElement(elementUnderPointer)) return;
      if (elementUnderPointer === refElementUnderPointer.current) return;
      refElementUnderPointer.current = elementUnderPointer;
      setHoveredElement(elementUnderPointer);
    };
    document.addEventListener("pointermove", handlePointerMove, { passive: true });
    return () => document.removeEventListener("pointermove", handlePointerMove);
  }, []);

  useEffect(() => {
    const handleWheel = (event: WheelEvent) => {
      if (!event.altKey || refIsMoving.current || openInsertMenu.peek()) return;
      const innermostElement = document.elementFromPoint(event.clientX, event.clientY);
      if (!isPageElement(innermostElement)) return;
      event.preventDefault();
      refWheelDelta.current +=
        event.deltaMode === WheelEvent.DOM_DELTA_PIXEL
          ? event.deltaY
          : Math.sign(event.deltaY) * HOVER_EDITOR_WHEEL_STEP_PX;
      if (Math.abs(refWheelDelta.current) < HOVER_EDITOR_WHEEL_STEP_PX) return;
      const isClimbing = refWheelDelta.current < 0;
      refWheelDelta.current = 0;
      refElementUnderPointer.current = innermostElement;
      const currentElement = refHoveredElement.current;
      const baseElement = currentElement?.contains(innermostElement)
        ? currentElement
        : innermostElement;
      if (isClimbing) {
        if (isPageElement(baseElement.parentElement)) navigateTo(baseElement.parentElement);
        return;
      }
      if (baseElement === innermostElement) return;
      let childTowardPointer: Element = innermostElement;
      while (childTowardPointer.parentElement && childTowardPointer.parentElement !== baseElement) {
        childTowardPointer = childTowardPointer.parentElement;
      }
      navigateTo(childTowardPointer);
    };
    document.addEventListener("wheel", handleWheel, { passive: false, capture: true });
    return () => document.removeEventListener("wheel", handleWheel, { capture: true });
  }, []);

  // oxlint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    const handleClick = (event: MouseEvent) => {
      const isOverlayClick = event
        .composedPath()
        .some(
          (pathTarget) =>
            pathTarget instanceof Element &&
            (pathTarget.id === "react-scan-root" || pathTarget.matches(TOOLING_SELECTOR)),
        );
      if (isOverlayClick) return;
      if (openInsertMenu.peek()) {
        event.preventDefault();
        event.stopPropagation();
        openInsertMenu.value = null;
        return;
      }
      const clickedElement = document.elementFromPoint(event.clientX, event.clientY);
      if (!isPageElement(clickedElement)) return;
      if (isPinned.peek() && refHoveredElement.current?.contains(clickedElement)) return;
      if (isPinned.peek() && signalIsEditorLocked.peek()) {
        event.preventDefault();
        event.stopPropagation();
        flashLockedHint();
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      refElementUnderPointer.current = clickedElement;
      setHoveredElement(clickedElement);
      pinElement();
    };
    document.addEventListener("click", handleClick, true);
    return () => document.removeEventListener("click", handleClick, true);
  }, []);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        if (isPaused.peek() && !isPinned.peek()) {
          isPaused.value = false;
          refElementUnderPointer.current = null;
        } else closeEditorView();
        return;
      }
      if (isTypingTarget(document.activeElement)) return;
      if (event.key === "Shift" && !event.repeat) {
        isPaused.value = !isPaused.value;
        return;
      }
      if (event.key.toLowerCase() === "l" && !event.metaKey && !event.ctrlKey && !event.altKey) {
        signalIsEditorLocked.value = !signalIsEditorLocked.value;
        return;
      }
      const hoveredElement = refHoveredElement.current;
      if (!hoveredElement) return;
      if (event.key === "ArrowUp" && isPageElement(hoveredElement.parentElement)) {
        event.preventDefault();
        navigateTo(hoveredElement.parentElement);
      } else if (event.key === "ArrowDown" && hoveredElement.firstElementChild) {
        event.preventDefault();
        navigateTo(hoveredElement.firstElementChild);
      } else if (event.key === " ") {
        event.preventDefault();
        if (isPinned.peek()) closeEditorView();
        else pinElement();
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, []);

  // oxlint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    let frameId = 0;
    const measureHoveredElement = () => {
      const hoveredElement = refHoveredElement.current;
      const rect = hoveredElement?.isConnected ? hoveredElement.getBoundingClientRect() : null;
      const isRendered = rect !== null && (rect.width > 0 || rect.height > 0);
      const nextBox =
        rect && isRendered
          ? { top: rect.top, left: rect.left, width: rect.width, height: rect.height }
          : null;
      if (!isSameBox(hoveredBox.peek(), nextBox)) {
        hoveredBox.value = nextBox;
        const editorTarget = signalEditorTarget.peek();
        const isEditorTargetStale =
          editorTarget?.element !== hoveredElement || !isSameBox(editorTarget.box, nextBox);
        if (isPinned.peek() && hoveredElement && nextBox && isEditorTargetStale) {
          signalEditorTarget.value = { element: hoveredElement, box: nextBox };
        }
      }
      frameId = requestAnimationFrame(measureHoveredElement);
    };
    frameId = requestAnimationFrame(measureHoveredElement);
    return () => cancelAnimationFrame(frameId);
  }, []);

  const insertFromTemplate = (elementTemplate: ElementTemplate) => {
    const referenceElement = refHoveredElement.current;
    const insertMenu = openInsertMenu.peek();
    openInsertMenu.value = null;
    if (!(referenceElement instanceof HTMLElement) || !insertMenu) return;
    const newElement = insertElement(referenceElement, insertMenu.side, elementTemplate.create());
    refElementUnderPointer.current = newElement;
    setHoveredElement(newElement);
    pinElement();
  };

  const selectParent = () => {
    const parentElement = refHoveredElement.current?.parentElement ?? null;
    if (isPageElement(parentElement)) navigateTo(parentElement);
  };

  const startMove = (event: PointerEvent) => {
    const movingElement = refHoveredElement.current;
    if (!(movingElement instanceof HTMLElement)) return;
    event.preventDefault();
    refIsMoving.current = true;
    const originalOpacity = movingElement.style.opacity;
    movingElement.style.opacity = HOVER_EDITOR_MOVING_OPACITY;
    const startTranslate = parseTranslate(movingElement.style.translate);
    const startPointerX = event.clientX;
    const startPointerY = event.clientY;

    const handleMovePointerMove = (moveEvent: PointerEvent) => {
      const translateX = startTranslate.x + moveEvent.clientX - startPointerX;
      const translateY = startTranslate.y + moveEvent.clientY - startPointerY;
      movingElement.style.translate = `${translateX}px ${translateY}px`;
      refMovePlan.current = findMoveTarget(movingElement, moveEvent.clientX, moveEvent.clientY);
      dropIndicator.value = refMovePlan.current ? toDropIndicator(refMovePlan.current) : null;
    };
    const handleMovePointerUp = () => {
      document.removeEventListener("pointermove", handleMovePointerMove);
      document.removeEventListener("pointerup", handleMovePointerUp);
      dropIndicator.value = null;
      movingElement.style.opacity = originalOpacity;
      executeMove(movingElement, refMovePlan.current, startTranslate).finally(() => {
        refMovePlan.current = null;
        refIsMoving.current = false;
      });
    };
    document.addEventListener("pointermove", handleMovePointerMove);
    document.addEventListener("pointerup", handleMovePointerUp);
  };

  const box = hoveredBox.value;
  if (!box) return null;

  const isTabBelow =
    box.height <= HOVER_EDITOR_TAB_BELOW_MAX_HEIGHT_PX || box.top < HOVER_EDITOR_TAB_HEIGHT_PX + HOVER_EDITOR_BUBBLE_GAP_PX;
  const toolbarPosition = getPanelPosition(box, HOVER_EDITOR_SIDE_TOOLBAR_WIDTH_PX);
  const transition = isGliding.value ? glideTransition : "none";
  const bubbleScaleTransition = `transform ${HOVER_EDITOR_FADE_IN_MS}ms ${HOVER_EDITOR_EASING}`;
  const bubbleTransition = isGliding.value
    ? `${glideTransition}, ${bubbleScaleTransition}`
    : bubbleScaleTransition;
  // While an element is being edited the controls step aside so the page stays workable; they return when the pointer comes back.
  const areControlsVisible =
    !isPinned.value ||
    isPointerNearControls.value ||
    isCopyMenuOpen.value ||
    Boolean(openInsertMenu.value) ||
    Boolean(dropIndicator.value);
  const controlsStyle = {
    opacity: areControlsVisible ? 1 : 0,
    visibility: areControlsVisible ? "visible" : "hidden",
    transition: `opacity ${HOVER_EDITOR_FADE_IN_MS}ms ${HOVER_EDITOR_EASING}, visibility ${HOVER_EDITOR_FADE_IN_MS}ms`,
  } as const;
  const guidesStyle = {
    opacity: areControlsVisible ? 1 : HOVER_EDITOR_IDLE_GUIDES_OPACITY,
    transition: `opacity ${HOVER_EDITOR_FADE_IN_MS}ms ${HOVER_EDITOR_EASING}`,
  };

  return (
    <div
      className="lens-dock fixed inset-0 pointer-events-none z-[124124124123]"
      style={{
        animation: `fadeIn ${HOVER_EDITOR_FADE_IN_MS}ms ${HOVER_EDITOR_EASING}`,
        "--dock-outline": HOVER_EDITOR_OUTLINE_COLOR,
      }}
    >
      <div style={guidesStyle}>
      <div
        className="absolute inset-x-0"
        style={{ top: box.top, borderTop: guideBorder, transition }}
      />
      <div
        className="absolute inset-x-0"
        style={{ top: box.top + box.height, borderTop: guideBorder, transition }}
      />
      <div
        className="absolute inset-y-0"
        style={{ left: box.left, borderLeft: guideBorder, transition }}
      />
      <div
        className="absolute inset-y-0"
        style={{ left: box.left + box.width, borderLeft: guideBorder, transition }}
      />

      <div
        className="absolute"
        style={{
          top: box.top,
          left: box.left,
          width: box.width,
          height: box.height,
          // Blue only while picking: once chosen the element shows clean (the guides still mark it).
          border: isPinned.value ? "none" : `2px solid ${HOVER_EDITOR_OUTLINE_COLOR}`,
          transition,
        }}
      />

      <div
        className={cn(
          "lens-tab",
          isTabBelow ? "is-below" : "is-above",
          isPinned.value && signalIsEditorLocked.value && "is-locked",
        )}
        style={{
          top: isTabBelow ? box.top + box.height + EDGE_THICKNESS_PX : box.top - HOVER_EDITOR_TAB_HEIGHT_PX - EDGE_THICKNESS_PX,
          left: box.left,
          transition,
          transform: isLockedHintVisible.value ? "scale(1.12)" : "none",
        }}
      >
        {isPinned.value && signalIsEditorLocked.value && <Icon name="icon-lock" size={10} />}
        {isLockedHintVisible.value ? "Bloqueado · L para soltar" : (inspectedElement.value?.tagName.toLowerCase() ?? "")}
        {!isLockedHintVisible.value && (
          <i>
            {Math.round(box.width)}×{Math.round(box.height)}
          </i>
        )}
      </div>
      </div>

      {isPinned.value && (
        <div style={controlsStyle} {...{ [CONTROLS_ATTRIBUTE]: "" }}>
          <div
            className="lens-dock-bar absolute pointer-events-auto"
            style={{ top: toolbarPosition.top, left: toolbarPosition.left, transition }}
          >
            <DockButton title="Seleccionar el padre" icon="icon-arrow-up" shortcut="↑" tipAlign="start" onClick={selectParent} />
            <DockDivider />
            <button type="button" onClick={openAskAi} className="lens-dock-btn is-primary">
              <Icon name="icon-sparkles" size={14} />
              Ask AI
            </button>
            <DockDivider />
            <DockButton title="Mover" hint="Arrastra a otro lugar" icon="icon-move" className="cursor-move" onPointerDown={startMove} />
            <span className="relative inline-flex">
              <DockButton
                title="Copiar"
                icon="icon-copy"
                isActive={isCopyMenuOpen.value}
                onClick={() => {
                  isCopyMenuOpen.value = !isCopyMenuOpen.value;
                }}
              />
              {isCopyMenuOpen.value && (
                <div className="lens-dock-menu">
                  {COPY_OPTIONS.map((copyOption) => (
                    <button key={copyOption.id} type="button" onClick={() => copyFromToolbar(copyOption.id)}>
                      {copyOption.label}
                    </button>
                  ))}
                </div>
              )}
            </span>
            {HOVER_ACTIONS.map((hoverAction) => (
              <DockButton
                key={hoverAction.id}
                title={hoverAction.title}
                hint={HOVER_ACTION_HINTS[hoverAction.id]}
                icon={hoverAction.icon}
                onClick={() => runHoverAction(hoverAction.id)}
              />
            ))}
            <DockDivider />
            <DockButton
              title="Guardar en la galería"
              icon="icon-layers"
              onClick={() => {
                if (refHoveredElement.current) signalSaveComponentTarget.value = refHoveredElement.current;
              }}
            />
            <DockButton
              title={signalIsEditorLocked.value ? "Desbloquear" : "Bloquear la selección"}
              hint={signalIsEditorLocked.value ? undefined : "Los clics no cambian de elemento"}
              icon={signalIsEditorLocked.value ? "icon-lock" : "icon-lock-open"}
              shortcut="L"
              isActive={signalIsEditorLocked.value}
              onClick={() => {
                signalIsEditorLocked.value = !signalIsEditorLocked.value;
              }}
            />
            {toolbarFeedback.value && (
              <span className={cn("lens-dock-feedback", toolbarFeedback.value.isError && "is-error")}>
                <Icon name={toolbarFeedback.value.isError ? "icon-close" : "icon-check"} size={12} />
                {toolbarFeedback.value.message}
              </span>
            )}
            <DockButton
              title="Cerrar"
              icon="icon-close"
              shortcut="Esc"
              tipAlign="end"
              onClick={() => {
                signalIsPlaying.value = false;
              }}
            />
          </div>
        </div>
      )}

      {inspectedElement.value && !dropIndicator.value && !isPinned.value && (
        <StylePanel
          element={inspectedElement.value}
          box={box}
          transition={transition}
          isPaused={isPaused.value}
          onSelect={setHoveredElement}
        />
      )}

      {dropIndicator.value && (
        <>
          <div
            className={dropIndicator.value.isBox ? "absolute rounded-md" : "absolute rounded-full"}
            style={{
              top: dropIndicator.value.top,
              left: dropIndicator.value.left,
              width: dropIndicator.value.width,
              height: dropIndicator.value.height,
              ...(dropIndicator.value.isBox
                ? {
                    border: `2px dashed ${HOVER_EDITOR_GUIDE_COLOR}`,
                    background: "rgba(232, 80, 58, 0.06)",
                  }
                : { background: HOVER_EDITOR_GUIDE_COLOR }),
            }}
          />
          <div
            className="absolute px-2 py-1 rounded-md bg-[#0a0a0a] text-white text-[12px] whitespace-nowrap shadow-lg"
            style={{
              top: Math.max(
                HOVER_EDITOR_TOOLBAR_GAP_PX,
                Math.min(
                  dropIndicator.value.isBox
                    ? dropIndicator.value.top + HOVER_EDITOR_TOOLBAR_GAP_PX
                    : dropIndicator.value.top +
                        dropIndicator.value.height +
                        HOVER_EDITOR_TOOLBAR_GAP_PX,
                  window.innerHeight - HOVER_EDITOR_TOOLBAR_HEIGHT_PX,
                ),
              ),
              left: Math.max(
                HOVER_EDITOR_TOOLBAR_GAP_PX,
                dropIndicator.value.left +
                  (dropIndicator.value.isBox ? HOVER_EDITOR_TOOLBAR_GAP_PX : 0),
              ),
            }}
          >
            {dropIndicator.value.label}
          </div>
        </>
      )}

      {isPinned.value && touchedSide.value && !dropIndicator.value && (
        <div style={controlsStyle} {...{ [CONTROLS_ATTRIBUTE]: "" }}>
          <div className="lens-edge" style={{ ...getEdgeStyle(box, touchedSide.value), transition }} />
          <button
            type="button"
            title={INSERT_SIDE_TITLES[touchedSide.value]}
            aria-label={INSERT_SIDE_TITLES[touchedSide.value]}
            onClick={() => {
              const insertSide = touchedSide.peek();
              if (!insertSide) return;
              const bubbleCenter = getBubbleCenter(box, insertSide);
              openInsertMenu.value = { side: insertSide, anchorX: bubbleCenter.x, anchorY: bubbleCenter.y };
            }}
            className="lens-edge-handle"
            style={{
              top: getBubbleCenter(box, touchedSide.value).y - HOVER_EDITOR_BUBBLE_SIZE_PX / 2,
              left: getBubbleCenter(box, touchedSide.value).x - HOVER_EDITOR_BUBBLE_SIZE_PX / 2,
              width: HOVER_EDITOR_BUBBLE_SIZE_PX,
              height: HOVER_EDITOR_BUBBLE_SIZE_PX,
              transition: bubbleTransition,
            }}
          >
            <Icon name="icon-plus" size={11} />
          </button>
        </div>
      )}

      {openInsertMenu.value && (
        <InsertMenu
          anchorX={openInsertMenu.value.anchorX}
          anchorY={openInsertMenu.value.anchorY + HOVER_EDITOR_BUBBLE_SIZE_PX}
          onSelect={insertFromTemplate}
          onClose={() => {
            openInsertMenu.value = null;
          }}
        />
      )}

    </div>
  );
};
