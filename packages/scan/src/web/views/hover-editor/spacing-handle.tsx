import { useSignal } from "@preact/signals";
import { HOVER_EDITOR_FAST_DRAG_MULTIPLIER } from "~web/constants";
import { cn } from "~web/utils/helpers";
import { resizeLength } from "~web/utils/resize-length";

interface SpacingHandleProps {
  element: Element;
  property: string;
  side: SpacingSide;
  kind: SpacingKind;
  declaredValue: string;
  onChange: (value: string) => void;
}

export type SpacingSide = "top" | "right" | "bottom" | "left";

type SpacingKind = "margin" | "padding";

const SPACING_HANDLE_LENGTH = "53%";

const SIDE_POSITION_CLASSES: Record<SpacingSide, string> = {
  top: "top-0 inset-x-0 mx-auto h-1 rounded-b cursor-ns-resize",
  bottom: "bottom-0 inset-x-0 mx-auto h-1 rounded-t cursor-ns-resize",
  left: "left-0 inset-y-0 my-auto w-1 rounded-r cursor-ew-resize",
  right: "right-0 inset-y-0 my-auto w-1 rounded-l cursor-ew-resize",
};

const isHorizontalSide = (side: SpacingSide) => side === "top" || side === "bottom";

const getOutwardDelta = (side: SpacingSide, deltaX: number, deltaY: number) => {
  if (side === "top") return -deltaY;
  if (side === "bottom") return deltaY;
  if (side === "left") return -deltaX;
  return deltaX;
};

export const SpacingHandle = (props: SpacingHandleProps) => {
  const isDragging = useSignal(false);

  const handlePointerDown = (event: PointerEvent) => {
    event.preventDefault();
    event.stopPropagation();
    const startValue = props.declaredValue;
    const startPixels =
      Number.parseFloat(getComputedStyle(props.element).getPropertyValue(props.property)) || 0;
    const startPointerX = event.clientX;
    const startPointerY = event.clientY;
    isDragging.value = true;

    const handlePointerMove = (moveEvent: PointerEvent) => {
      const outwardDelta = getOutwardDelta(
        props.side,
        moveEvent.clientX - startPointerX,
        moveEvent.clientY - startPointerY,
      );
      const growth = props.kind === "margin" ? outwardDelta : -outwardDelta;
      const multiplier = moveEvent.shiftKey ? HOVER_EDITOR_FAST_DRAG_MULTIPLIER : 1;
      const nextPixels = startPixels + growth * multiplier;
      const boundedPixels = props.kind === "padding" ? Math.max(0, nextPixels) : nextPixels;
      props.onChange(resizeLength(startValue, startPixels, boundedPixels));
    };
    const handlePointerUp = () => {
      isDragging.value = false;
      document.removeEventListener("pointermove", handlePointerMove);
      document.removeEventListener("pointerup", handlePointerUp);
    };
    document.addEventListener("pointermove", handlePointerMove);
    document.addEventListener("pointerup", handlePointerUp);
  };

  return (
    <span
      role="slider"
      aria-label={`${props.kind} ${props.side}`}
      title={`Arrastra para cambiar ${props.property}`}
      onPointerDown={handlePointerDown}
      className={cn(
        "absolute z-10 transition-colors",
        SIDE_POSITION_CLASSES[props.side],
        isDragging.value ? "bg-[#8e61e3]" : "bg-white/20 hover:bg-[#8e61e3]",
      )}
      style={
        isHorizontalSide(props.side)
          ? { width: SPACING_HANDLE_LENGTH }
          : { height: SPACING_HANDLE_LENGTH }
      }
    />
  );
};
