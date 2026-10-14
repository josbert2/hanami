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
import { closeEditorView } from "./editor-view";
import { InsertMenu } from "./insert-menu";
import { StylePanel } from "./style-panel";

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
  { id: "delete", icon: "icon-trash", title: "Eliminar (se puede restablecer)" },
];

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

const INSERT_SIDES: Array<InsertSide> = ["top", "right", "bottom", "left"];

const INSERT_SIDE_TITLES: Record<InsertSide, string> = {
  top: "Agregar arriba",
  right: "Agregar a la derecha",
  bottom: "Agregar abajo",
  left: "Agregar a la izquierda",
};

// Bubbles sit outside the edges so they never cover a small element's own content.
const BUBBLE_OUTSET_PX = HOVER_EDITOR_BUBBLE_SIZE_PX / 2 + HOVER_EDITOR_BUBBLE_GAP_PX;

const getBubbleCenter = (box: HoveredBox, insertSide: InsertSide) => {
  const centerX = box.left + box.width / 2;
  const centerY = box.top + box.height / 2;
  if (insertSide === "top") return { x: centerX, y: box.top - BUBBLE_OUTSET_PX };
  if (insertSide === "bottom") return { x: centerX, y: box.top + box.height + BUBBLE_OUTSET_PX };
  if (insertSide === "left") return { x: box.left - BUBBLE_OUTSET_PX, y: centerY };
  return { x: box.left + box.width + BUBBLE_OUTSET_PX, y: centerY };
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
        toolbarFeedback.value = "Copiado";
      },
      () => {
        toolbarFeedback.value = "No se pudo copiar";
      },
    );
    setTimeout(() => {
      toolbarFeedback.value = null;
    }, COPY_FEEDBACK_DURATION_MS * 2);
  };
  const isPaused = signalIsInspectPaused;
  const openInsertMenu = useSignal<OpenInsertMenu | null>(null);
  const isCopyMenuOpen = useSignal(false);
  const toolbarFeedback = useSignal<string | null>(null);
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

  const toolbarAreaHeight = HOVER_EDITOR_TOOLBAR_HEIGHT_PX + HOVER_EDITOR_TOOLBAR_GAP_PX;
  const isToolbarAbove =
    box.top - toolbarAreaHeight - HOVER_EDITOR_BUBBLE_SIZE_PX - HOVER_EDITOR_BUBBLE_GAP_PX >= 0;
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
      className="fixed inset-0 pointer-events-none z-[124124124123] font-mono"
      style={{ animation: `fadeIn ${HOVER_EDITOR_FADE_IN_MS}ms ${HOVER_EDITOR_EASING}` }}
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

      {isPinned.value && signalIsEditorLocked.value && (
        <div
          className="absolute flex items-center gap-1 h-5 px-1.5 rounded bg-[#f97316] text-white text-[10.5px] whitespace-nowrap"
          style={{
            top: Math.max(0, box.top - 22),
            left: box.left,
            transition,
            transform: isLockedHintVisible.value ? "scale(1.12)" : "none",
            transformOrigin: "left bottom",
          }}
        >
          <Icon name="icon-lock" size={10} />
          {isLockedHintVisible.value ? "Bloqueado · L para soltar" : "Bloqueado"}
        </div>
      )}
      </div>

      <div style={controlsStyle} {...{ [CONTROLS_ATTRIBUTE]: "" }}>
      <div
        className="absolute pointer-events-auto"
        style={{
          top: isToolbarAbove
            ? box.top - toolbarAreaHeight - HOVER_EDITOR_BUBBLE_SIZE_PX - HOVER_EDITOR_BUBBLE_GAP_PX
            : box.top + box.height + HOVER_EDITOR_BUBBLE_SIZE_PX + HOVER_EDITOR_BUBBLE_GAP_PX,
          left: Math.max(HOVER_EDITOR_TOOLBAR_GAP_PX, box.left),
          paddingTop: isToolbarAbove ? 0 : HOVER_EDITOR_TOOLBAR_GAP_PX,
          paddingBottom: isToolbarAbove ? HOVER_EDITOR_TOOLBAR_GAP_PX : 0,
          transition,
        }}
      >
        <div
          className="flex items-center gap-0.5 px-1.5 rounded-lg bg-[#0a0a0a] text-white shadow-lg"
          style={{ height: HOVER_EDITOR_TOOLBAR_HEIGHT_PX, border: "1px solid #222" }}
        >
          <button
            type="button"
            title="Preguntar a la IA"
            onClick={openAskAi}
            className="flex items-center gap-1.5 h-7 px-2 rounded-md text-[13px] hover:bg-white/10"
          >
            <Icon name="icon-sparkles" size={14} />
            Ask AI
          </button>
          <div className="w-px h-5 mx-1 bg-white/20" />
          <button
            type="button"
            title="Mover"
            onPointerDown={startMove}
            className="flex items-center justify-center w-7 h-7 rounded-md cursor-move hover:bg-white/10"
          >
            <Icon name="icon-move" size={14} />
          </button>
          <div className="relative">
            <button
              type="button"
              title="Copiar"
              onClick={() => {
                isCopyMenuOpen.value = !isCopyMenuOpen.value;
              }}
              className="flex items-center justify-center w-7 h-7 rounded-md hover:bg-white/10"
            >
              <Icon name="icon-copy" size={14} />
            </button>
            {isCopyMenuOpen.value && (
              <div
                className="absolute left-0 top-full mt-1 py-1 rounded-lg bg-[#0a0a0a] shadow-lg text-[12px] whitespace-nowrap"
                style={{ border: "1px solid rgba(255, 255, 255, 0.1)" }}
              >
                {COPY_OPTIONS.map((copyOption) => (
                  <button
                    key={copyOption.id}
                    type="button"
                    onClick={() => copyFromToolbar(copyOption.id)}
                    className="block w-full px-3 py-1.5 text-left hover:bg-white/10"
                  >
                    {copyOption.label}
                  </button>
                ))}
              </div>
            )}
          </div>
          {HOVER_ACTIONS.map((hoverAction) => (
            <button
              key={hoverAction.id}
              type="button"
              title={hoverAction.title}
              onClick={() => runHoverAction(hoverAction.id)}
              className="flex items-center justify-center w-7 h-7 rounded-md hover:bg-white/10"
            >
              <Icon name={hoverAction.icon} size={14} />
            </button>
          ))}
          {toolbarFeedback.value && (
            <span className="px-1.5 text-[12px] text-[#4ade80] whitespace-nowrap">
              {toolbarFeedback.value}
            </span>
          )}
          <button
            type="button"
            title="Guardar en la galería de componentes"
            onClick={() => {
              if (refHoveredElement.current) signalSaveComponentTarget.value = refHoveredElement.current;
            }}
            className="flex items-center gap-1.5 h-7 px-2 rounded-md text-[13px] text-[#cdb8ff] bg-[#8e61e3]/15 hover:bg-[#8e61e3]/30"
          >
            <Icon name="icon-layers" size={14} />
            Guardar
          </button>
          <button
            type="button"
            title={signalIsEditorLocked.value ? "Desbloquear (L)" : "Bloquear la selección para no cambiarla con clics sin querer (L)"}
            aria-pressed={signalIsEditorLocked.value}
            onClick={() => {
              signalIsEditorLocked.value = !signalIsEditorLocked.value;
            }}
            className={cn(
              "flex items-center justify-center w-7 h-7 rounded-md",
              signalIsEditorLocked.value ? "bg-[#f97316]/20 text-[#fb923c]" : "hover:bg-white/10",
            )}
          >
            <Icon name={signalIsEditorLocked.value ? "icon-lock" : "icon-lock-open"} size={14} />
          </button>
          <button
            type="button"
            title="Cerrar"
            onClick={() => {
              signalIsPlaying.value = false;
            }}
            className="flex items-center justify-center w-7 h-7 rounded-md hover:bg-white/10"
          >
            <Icon name="icon-close" size={14} />
          </button>
        </div>
      </div>
      </div>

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

      <div style={controlsStyle} {...{ [CONTROLS_ATTRIBUTE]: "" }}>
      {INSERT_SIDES.map((insertSide) => {
        const bubbleCenter = getBubbleCenter(box, insertSide);
        return (
          <button
            key={insertSide}
            type="button"
            title={INSERT_SIDE_TITLES[insertSide]}
            onClick={() => {
              openInsertMenu.value = {
                side: insertSide,
                anchorX: bubbleCenter.x,
                anchorY: bubbleCenter.y,
              };
            }}
            className="absolute flex items-center justify-center rounded-full pointer-events-auto bg-[#0a0a0a] text-white hover:scale-110"
            style={{
              width: HOVER_EDITOR_BUBBLE_SIZE_PX,
              height: HOVER_EDITOR_BUBBLE_SIZE_PX,
              top: bubbleCenter.y - HOVER_EDITOR_BUBBLE_SIZE_PX / 2,
              left: bubbleCenter.x - HOVER_EDITOR_BUBBLE_SIZE_PX / 2,
              border: "1px solid rgba(255, 255, 255, 0.4)",
              transition: bubbleTransition,
            }}
          >
            <Icon name="icon-plus" size={12} />
          </button>
        );
      })}
      </div>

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

      <div style={controlsStyle} {...{ [CONTROLS_ATTRIBUTE]: "" }}>
      <button
        type="button"
        title="Seleccionar el padre"
        onClick={selectParent}
        className="absolute flex items-center justify-center rounded-full pointer-events-auto bg-[#f97316] text-white hover:scale-110"
        style={{
          width: HOVER_EDITOR_BUBBLE_SIZE_PX,
          height: HOVER_EDITOR_BUBBLE_SIZE_PX,
          top: box.top + box.height + HOVER_EDITOR_BUBBLE_GAP_PX,
          left: box.left + box.width + HOVER_EDITOR_BUBBLE_GAP_PX,
          transition: bubbleTransition,
        }}
      >
        <Icon name="icon-arrow-up" size={12} />
      </button>
      </div>
    </div>
  );
};
