import { useSignal } from "@preact/signals";
import { createPortal } from "preact/compat";
import { useEffect, useRef } from "preact/hooks";
import {
  HOVER_EDITOR_COLOR_TOOLTIP_WIDTH_PX,
  HOVER_EDITOR_TOOLBAR_GAP_PX,
  HOVER_EDITOR_TOOLTIP_ARROW_PX,
  HOVER_EDITOR_TOOLTIP_OPEN_MS,
  HOVER_EDITOR_WIDGET_EASING,
} from "~web/constants";
import { cn } from "~web/utils/helpers";
import { ColorPicker } from "./color-picker";

interface ColorSwatchButtonProps {
  value: string;
  onChange: (value: string) => void;
  label?: string;
  swatchSize?: number;
  className?: string;
}

interface ColorTooltipProps {
  anchor: HTMLElement;
  value: string;
  onChange: (value: string) => void;
  onClose: () => void;
}

interface TooltipPosition {
  top: number;
  left: number;
  arrowLeft: number;
  isAbove: boolean;
}

const TOOLTIP_Z_INDEX = 124124124125;

const computePosition = (anchor: HTMLElement, tooltipHeight: number): TooltipPosition => {
  const anchorRect = anchor.getBoundingClientRect();
  const anchorCenterX = anchorRect.left + anchorRect.width / 2;
  const left = Math.max(
    HOVER_EDITOR_TOOLBAR_GAP_PX,
    Math.min(
      anchorCenterX - HOVER_EDITOR_COLOR_TOOLTIP_WIDTH_PX / 2,
      window.innerWidth - HOVER_EDITOR_COLOR_TOOLTIP_WIDTH_PX - HOVER_EDITOR_TOOLBAR_GAP_PX,
    ),
  );
  const spaceAbove = anchorRect.top - HOVER_EDITOR_TOOLTIP_ARROW_PX - HOVER_EDITOR_TOOLBAR_GAP_PX;
  const isAbove = spaceAbove >= tooltipHeight;
  const top = isAbove
    ? anchorRect.top - HOVER_EDITOR_TOOLTIP_ARROW_PX - tooltipHeight
    : anchorRect.bottom + HOVER_EDITOR_TOOLTIP_ARROW_PX;
  return { top, left, arrowLeft: anchorCenterX - left, isAbove };
};

const isSamePosition = (previous: TooltipPosition | null, next: TooltipPosition) =>
  previous !== null &&
  previous.top === next.top &&
  previous.left === next.left &&
  previous.isAbove === next.isAbove;

const ColorTooltip = ({ anchor, value, onChange, onClose }: ColorTooltipProps) => {
  const refTooltip = useRef<HTMLDivElement>(null);
  const position = useSignal<TooltipPosition | null>(null);

  useEffect(() => {
    let frameId = 0;
    const followAnchor = () => {
      const tooltipHeight = refTooltip.current?.offsetHeight ?? 0;
      const nextPosition = computePosition(anchor, tooltipHeight);
      if (!isSamePosition(position.peek(), nextPosition)) position.value = nextPosition;
      frameId = requestAnimationFrame(followAnchor);
    };
    followAnchor();
    return () => cancelAnimationFrame(frameId);
  }, [anchor]);

  useEffect(() => {
    const tooltip = refTooltip.current;
    if (!tooltip) return;
    const isAbove = position.peek()?.isAbove ?? true;
    tooltip.animate(
      [
        { opacity: 0, transform: `translateY(${isAbove ? 4 : -4}px) scale(0.96)` },
        { opacity: 1, transform: "none" },
      ],
      { duration: HOVER_EDITOR_TOOLTIP_OPEN_MS, easing: HOVER_EDITOR_WIDGET_EASING },
    );
  }, []);

  useEffect(() => {
    const handlePointerDown = (event: PointerEvent) => {
      const eventPath = event.composedPath();
      if (
        refTooltip.current &&
        !eventPath.includes(refTooltip.current) &&
        !eventPath.includes(anchor)
      ) {
        onClose();
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.stopPropagation();
      onClose();
    };
    document.addEventListener("pointerdown", handlePointerDown, true);
    document.addEventListener("keydown", handleKeyDown, true);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown, true);
      document.removeEventListener("keydown", handleKeyDown, true);
    };
  }, [anchor, onClose]);

  const currentPosition = position.value;

  return (
    <div
      ref={refTooltip}
      role="dialog"
      aria-label="Selector de color"
      onPointerDown={(event) => event.stopPropagation()}
      className="fixed p-2.5 rounded bg-[#0a0a0a] text-white text-[12px] font-mono shadow-lg pointer-events-auto"
      style={{
        top: currentPosition?.top ?? -9999,
        left: currentPosition?.left ?? -9999,
        width: HOVER_EDITOR_COLOR_TOOLTIP_WIDTH_PX,
        border: "1px solid #222",
        zIndex: TOOLTIP_Z_INDEX,
        transformOrigin: currentPosition
          ? `${currentPosition.arrowLeft}px ${currentPosition.isAbove ? "100%" : "0"}`
          : "center",
      }}
    >
      {currentPosition && (
        <span
          className="absolute w-2.5 h-2.5 bg-[#0a0a0a] rotate-45"
          style={{
            left: currentPosition.arrowLeft - HOVER_EDITOR_TOOLTIP_ARROW_PX / 2,
            ...(currentPosition.isAbove
              ? {
                  bottom: -HOVER_EDITOR_TOOLTIP_ARROW_PX / 2,
                  borderRight: "1px solid #222",
                  borderBottom: "1px solid #222",
                }
              : {
                  top: -HOVER_EDITOR_TOOLTIP_ARROW_PX / 2,
                  borderLeft: "1px solid #222",
                  borderTop: "1px solid #222",
                }),
          }}
        />
      )}
      <ColorPicker value={value} onChange={onChange} />
    </div>
  );
};

export const ColorSwatchButton = (props: ColorSwatchButtonProps) => {
  const isOpen = useSignal(false);
  const refButton = useRef<HTMLButtonElement>(null);
  const swatchSize = props.swatchSize ?? 12;
  const rootNode = refButton.current?.getRootNode();
  const portalTarget = rootNode instanceof ShadowRoot ? rootNode : null;

  return (
    <>
      <button
        ref={refButton}
        type="button"
        title="Elegir color"
        aria-haspopup="dialog"
        aria-expanded={isOpen.value}
        onClick={() => {
          isOpen.value = !isOpen.value;
        }}
        className={cn(
          "flex items-center gap-1.5 rounded transition-colors",
          props.label !== undefined && "px-1 hover:bg-white/10",
          props.className,
        )}
      >
        <span
          className={cn(
            "relative inline-block shrink-0 overflow-hidden rounded-full hover-editor-checkerboard",
            isOpen.value && "ring-1 ring-[#c6f432]",
          )}
          style={{ width: swatchSize, height: swatchSize }}
        >
          <span className="absolute inset-0" style={{ background: props.value }} />
        </span>
        {props.label !== undefined && <span className="font-semibold">{props.label}</span>}
      </button>
      {isOpen.value &&
        refButton.current &&
        portalTarget &&
        createPortal(
          <ColorTooltip
            anchor={refButton.current}
            value={props.value}
            onChange={props.onChange}
            onClose={() => {
              isOpen.value = false;
            }}
          />,
          portalTarget,
        )}
    </>
  );
};
