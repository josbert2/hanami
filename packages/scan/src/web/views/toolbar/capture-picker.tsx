import { useSignal } from "@preact/signals";
import { useEffect } from "preact/hooks";
import { createPortal } from "preact/compat";
import { CAPTURE_MIN_AREA_PX, OUTPUT_PREVIEW_Z_INDEX, REACT_SCAN_ROOT_ID } from "~web/constants";
import {
  CAPTURE_OVERLAY_SELECTOR,
  captureAreaImage,
  captureElementImage,
  signalCapturePicker,
} from "~web/utils/page-capture";

interface HighlightBox {
  left: number;
  top: number;
  width: number;
  height: number;
}

interface DragArea {
  startX: number;
  startY: number;
  currentX: number;
  currentY: number;
}

const closePicker = () => {
  signalCapturePicker.value = null;
};

const findPageElement = (clientX: number, clientY: number) =>
  document
    .elementsFromPoint(clientX, clientY)
    .find(
      (candidate) =>
        !candidate.closest(CAPTURE_OVERLAY_SELECTOR) &&
        candidate !== document.documentElement &&
        candidate !== document.body,
    ) ?? null;

const PickerHint = ({ text }: { text: string }) => (
  <div
    className="fixed left-1/2 top-4 -translate-x-1/2 px-3 py-1.5 rounded-full bg-[#0a0a0a] text-[11.5px] font-mono text-white pointer-events-none"
    style={{ border: "1px solid #2a2a2a", zIndex: OUTPUT_PREVIEW_Z_INDEX }}
  >
    {text}
  </div>
);

const ElementPicker = () => {
  const highlight = useSignal<HighlightBox | null>(null);

  useEffect(() => {
    let hoveredElement: Element | null = null;
    const handlePointerMove = (event: PointerEvent) => {
      hoveredElement = findPageElement(event.clientX, event.clientY);
      const rect = hoveredElement?.getBoundingClientRect();
      highlight.value = rect ? { left: rect.left, top: rect.top, width: rect.width, height: rect.height } : null;
    };
    const handleClick = (event: MouseEvent) => {
      const clickedElement = findPageElement(event.clientX, event.clientY);
      if (!clickedElement) return;
      event.preventDefault();
      event.stopPropagation();
      closePicker();
      requestAnimationFrame(() => void captureElementImage(clickedElement));
    };
    const blockPointer = (event: PointerEvent) => {
      if (findPageElement(event.clientX, event.clientY)) {
        event.preventDefault();
        event.stopPropagation();
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.stopPropagation();
      closePicker();
    };
    document.addEventListener("pointermove", handlePointerMove, true);
    document.addEventListener("pointerdown", blockPointer, true);
    document.addEventListener("click", handleClick, true);
    document.addEventListener("keydown", handleKeyDown, true);
    return () => {
      document.removeEventListener("pointermove", handlePointerMove, true);
      document.removeEventListener("pointerdown", blockPointer, true);
      document.removeEventListener("click", handleClick, true);
      document.removeEventListener("keydown", handleKeyDown, true);
    };
  }, []);

  return (
    <>
      <PickerHint text="Haz clic en el elemento que quieres capturar · Esc para cancelar" />
      {highlight.value && (
        <div
          className="fixed pointer-events-none rounded-sm"
          style={{
            left: `${highlight.value.left}px`,
            top: `${highlight.value.top}px`,
            width: `${highlight.value.width}px`,
            height: `${highlight.value.height}px`,
            zIndex: OUTPUT_PREVIEW_Z_INDEX - 1,
            border: "2px solid #8e61e3",
            background: "rgba(142, 97, 227, 0.12)",
          }}
        />
      )}
    </>
  );
};

const AreaPicker = () => {
  const dragArea = useSignal<DragArea | null>(null);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.stopPropagation();
      closePicker();
    };
    document.addEventListener("keydown", handleKeyDown, true);
    return () => document.removeEventListener("keydown", handleKeyDown, true);
  }, []);

  const selection = dragArea.value && {
    left: Math.min(dragArea.value.startX, dragArea.value.currentX),
    top: Math.min(dragArea.value.startY, dragArea.value.currentY),
    width: Math.abs(dragArea.value.currentX - dragArea.value.startX),
    height: Math.abs(dragArea.value.currentY - dragArea.value.startY),
  };

  return (
    <div
      className="fixed inset-0 cursor-crosshair"
      style={{ zIndex: OUTPUT_PREVIEW_Z_INDEX - 1, background: selection ? "transparent" : "rgba(0, 0, 0, 0.25)" }}
      onPointerDown={(event) => {
        event.currentTarget.setPointerCapture(event.pointerId);
        dragArea.value = {
          startX: event.clientX,
          startY: event.clientY,
          currentX: event.clientX,
          currentY: event.clientY,
        };
      }}
      onPointerMove={(event) => {
        if (!dragArea.value) return;
        dragArea.value = { ...dragArea.value, currentX: event.clientX, currentY: event.clientY };
      }}
      onPointerUp={() => {
        const finalSelection = selection;
        dragArea.value = null;
        closePicker();
        if (!finalSelection || finalSelection.width < CAPTURE_MIN_AREA_PX || finalSelection.height < CAPTURE_MIN_AREA_PX) return;
        requestAnimationFrame(() => void captureAreaImage(finalSelection));
      }}
    >
      <PickerHint text="Arrastra para elegir el área · Esc para cancelar" />
      {selection && (
        <div
          className="fixed pointer-events-none"
          style={{
            left: `${selection.left}px`,
            top: `${selection.top}px`,
            width: `${selection.width}px`,
            height: `${selection.height}px`,
            border: "1.5px solid #8e61e3",
            boxShadow: "0 0 0 9999px rgba(0, 0, 0, 0.35)",
          }}
        />
      )}
    </div>
  );
};

export const CapturePicker = () => {
  const shadowRoot = document.getElementById(REACT_SCAN_ROOT_ID)?.shadowRoot;
  const pickerMode = signalCapturePicker.value;
  if (!shadowRoot || !pickerMode) return null;
  return createPortal(pickerMode === "elemento" ? <ElementPicker /> : <AreaPicker />, shadowRoot);
};
