import { useSignal } from "@preact/signals";
import { RADIUS_DRAG_MAX_PX, RADIUS_PRESETS, RADIUS_PREVIEW_HEIGHT_PX } from "~web/constants";
import { cn } from "~web/utils/helpers";
import { EditableValue } from "./editable-value";

type RadiusCorner = "top-left" | "top-right" | "bottom-right" | "bottom-left";

interface RadiusSectionProps {
  computedStyle: CSSStyleDeclaration;
  editProperty: (property: string) => (value: string) => void;
}

interface CornerLayout {
  corner: RadiusCorner;
  inwardX: number;
  inwardY: number;
  positionClassName: string;
}

const CORNER_LAYOUTS: Array<CornerLayout> = [
  { corner: "top-left", inwardX: 1, inwardY: 1, positionClassName: "left-0 top-0" },
  { corner: "top-right", inwardX: -1, inwardY: 1, positionClassName: "right-0 top-0" },
  { corner: "bottom-right", inwardX: -1, inwardY: -1, positionClassName: "right-0 bottom-0" },
  { corner: "bottom-left", inwardX: 1, inwardY: -1, positionClassName: "left-0 bottom-0" },
];

const cornerProperty = (corner: RadiusCorner) => `border-${corner}-radius`;

const CORNER_STYLE_KEYS: Record<RadiusCorner, "borderTopLeftRadius" | "borderTopRightRadius" | "borderBottomRightRadius" | "borderBottomLeftRadius"> = {
  "top-left": "borderTopLeftRadius",
  "top-right": "borderTopRightRadius",
  "bottom-right": "borderBottomRightRadius",
  "bottom-left": "borderBottomLeftRadius",
};

const readCornerPx = (computedStyle: CSSStyleDeclaration, corner: RadiusCorner) =>
  Number.parseFloat(computedStyle[CORNER_STYLE_KEYS[corner]]) || 0;

export const RadiusSection = ({ computedStyle, editProperty }: RadiusSectionProps) => {
  const isPerCorner = useSignal(false);
  const draggingCorner = useSignal<RadiusCorner | null>(null);
  const cornerValues = CORNER_LAYOUTS.map((layout) => readCornerPx(computedStyle, layout.corner));
  const isUniform = cornerValues.every((cornerValue) => cornerValue === cornerValues[0]);
  const previewRadius = cornerValues.map((cornerValue) => `${Math.min(cornerValue, RADIUS_PREVIEW_HEIGHT_PX / 2)}px`).join(" ");

  const applyRadius = (corner: RadiusCorner, radiusPx: number) => {
    const value = `${Math.max(0, Math.round(radiusPx))}px`;
    if (isPerCorner.value) editProperty(cornerProperty(corner))(value);
    else editProperty("border-radius")(value);
  };

  const startCornerDrag = (layout: CornerLayout) => (event: PointerEvent) => {
    event.preventDefault();
    event.stopPropagation();
    const startX = event.clientX;
    const startY = event.clientY;
    const startRadius = Math.min(readCornerPx(computedStyle, layout.corner), RADIUS_DRAG_MAX_PX);
    draggingCorner.value = layout.corner;
    const handlePointerMove = (moveEvent: PointerEvent) => {
      const inwardDistance =
        ((moveEvent.clientX - startX) * layout.inwardX + (moveEvent.clientY - startY) * layout.inwardY) / 2;
      applyRadius(layout.corner, Math.min(RADIUS_DRAG_MAX_PX, startRadius + inwardDistance));
    };
    const handlePointerUp = () => {
      draggingCorner.value = null;
      document.removeEventListener("pointermove", handlePointerMove);
      document.removeEventListener("pointerup", handlePointerUp);
    };
    document.addEventListener("pointermove", handlePointerMove);
    document.addEventListener("pointerup", handlePointerUp);
  };

  const activePreset = isUniform ? RADIUS_PRESETS.find((preset) => preset.px === cornerValues[0]) : undefined;

  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex items-center justify-between">
        <span className="text-[10.5px] text-white/50">Arrastra una esquina para redondear</span>
        <div className="flex gap-0.5 p-0.5 rounded bg-[#141414]" style={{ border: "1px solid #222" }}>
          {[
            { label: "Todas", value: false },
            { label: "Por esquina", value: true },
          ].map((modeOption) => (
            <button
              key={modeOption.label}
              type="button"
              aria-pressed={isPerCorner.value === modeOption.value}
              onClick={() => {
                isPerCorner.value = modeOption.value;
              }}
              className={cn(
                "h-5 px-1.5 rounded-sm text-[10.5px] transition-colors",
                isPerCorner.value === modeOption.value ? "bg-[#8e61e3]/25 text-[#cdb8ff]" : "text-[#888] hover:text-white",
              )}
            >
              {modeOption.label}
            </button>
          ))}
        </div>
      </div>

      <div className="relative" style={{ height: RADIUS_PREVIEW_HEIGHT_PX }}>
        <div
          className="absolute inset-3 flex items-center justify-center bg-[#8e61e3]/15"
          style={{
            borderRadius: previewRadius,
            border: "1.5px solid rgba(142, 97, 227, 0.7)",
            transition: draggingCorner.value ? "none" : "border-radius 120ms ease-out",
          }}
        >
          {!isPerCorner.value && (
            <div className="w-16">
              <EditableValue
                value={`${cornerValues[0]}px`}
                onChange={editProperty("border-radius")}
                min={0}
              />
            </div>
          )}
        </div>
        {CORNER_LAYOUTS.map((layout, layoutIndex) => (
          <div key={layout.corner} className={cn("absolute flex items-center gap-1", layout.positionClassName)}>
            <button
              type="button"
              title={`Arrastra para redondear (${layout.corner})`}
              onPointerDown={startCornerDrag(layout)}
              className={cn(
                "w-3 h-3 rounded-full cursor-nwse-resize transition-transform",
                draggingCorner.value === layout.corner ? "bg-white scale-125" : "bg-[#8e61e3] hover:scale-125",
              )}
              style={{
                cursor: layout.inwardX === layout.inwardY ? "nwse-resize" : "nesw-resize",
                boxShadow: "0 0 0 2px #0a0a0a",
              }}
            />
            {isPerCorner.value && (
              <div className="w-12">
                <EditableValue
                  value={`${cornerValues[layoutIndex]}px`}
                  onChange={editProperty(cornerProperty(layout.corner))}
                  min={0}
                />
              </div>
            )}
          </div>
        ))}
      </div>

      <div className="grid gap-1" style={{ gridTemplateColumns: `repeat(${RADIUS_PRESETS.length}, minmax(0, 1fr))` }}>
        {RADIUS_PRESETS.map((preset) => (
          <button
            key={preset.label}
            type="button"
            title={`rounded-${preset.label} · ${preset.px >= 9999 ? "9999px" : `${preset.px}px`}`}
            aria-pressed={activePreset?.label === preset.label}
            onClick={() => editProperty("border-radius")(`${preset.px}px`)}
            className={cn(
              "flex flex-col items-center gap-1 py-1.5 rounded transition-colors",
              activePreset?.label === preset.label ? "bg-[#8e61e3]/20" : "hover:bg-[#1e1e1e]",
            )}
            style={{
              border: `1px solid ${activePreset?.label === preset.label ? "rgba(142, 97, 227, 0.6)" : "#222"}`,
            }}
          >
            <span
              className="block w-4 h-4"
              style={{
                borderTop: "2px solid currentColor",
                borderLeft: "2px solid currentColor",
                borderTopLeftRadius: `${Math.min(preset.px, 16)}px`,
                color: activePreset?.label === preset.label ? "#cdb8ff" : "#888",
              }}
            />
            <span className={cn("text-[9.5px]", activePreset?.label === preset.label ? "text-[#cdb8ff]" : "text-[#888]")}>
              {preset.label}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
};
