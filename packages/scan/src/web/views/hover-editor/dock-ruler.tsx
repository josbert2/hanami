import { useSignal } from "@preact/signals";
import { useEffect } from "preact/hooks";
import { HOVER_EDITOR_GUIDE_COLOR } from "~web/constants";

interface DockRulerProps {
  onClose: () => void;
}

interface RulerPoint {
  x: number;
  y: number;
}

const LABEL_OFFSET_PX = 12;
const guideLine = `1px dashed ${HOVER_EDITOR_GUIDE_COLOR}`;

export const DockRuler = ({ onClose }: DockRulerProps) => {
  const pointer = useSignal<RulerPoint | null>(null);
  const dragStart = useSignal<RulerPoint | null>(null);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.stopImmediatePropagation();
      onClose();
    };
    window.addEventListener("keydown", handleKeyDown, true);
    return () => window.removeEventListener("keydown", handleKeyDown, true);
  }, []);

  const current = pointer.value;
  const start = dragStart.value;
  const measuredBox =
    start && current
      ? {
          left: Math.min(start.x, current.x),
          top: Math.min(start.y, current.y),
          width: Math.abs(current.x - start.x),
          height: Math.abs(current.y - start.y),
        }
      : null;

  return (
    <div
      className="fixed inset-0 pointer-events-auto cursor-crosshair z-[124124124125] font-mono"
      onPointerMove={(event) => {
        pointer.value = { x: event.clientX, y: event.clientY };
      }}
      onPointerDown={(event) => {
        event.preventDefault();
        dragStart.value = { x: event.clientX, y: event.clientY };
      }}
      onPointerLeave={() => {
        pointer.value = null;
      }}
    >
      {current && (
        <>
          <div className="absolute inset-x-0" style={{ top: current.y, borderTop: guideLine }} />
          <div className="absolute inset-y-0" style={{ left: current.x, borderLeft: guideLine }} />
        </>
      )}
      {measuredBox && (
        <div
          className="absolute"
          style={{
            ...measuredBox,
            border: `1px solid ${HOVER_EDITOR_GUIDE_COLOR}`,
            background: "rgba(232, 80, 58, 0.08)",
          }}
        />
      )}
      {current && (
        <div
          className="absolute px-2 py-1 rounded-md bg-[#0a0a0a] text-white text-[11px] whitespace-nowrap shadow-lg"
          style={{ top: current.y + LABEL_OFFSET_PX, left: current.x + LABEL_OFFSET_PX }}
        >
          {measuredBox
            ? `${Math.round(measuredBox.width)} × ${Math.round(measuredBox.height)} px`
            : `x ${Math.round(current.x)} · y ${Math.round(current.y)}`}
        </div>
      )}
      {!start && (
        <div className="absolute top-4 inset-x-0 mx-auto w-fit px-3 py-1.5 rounded-lg bg-[#0a0a0a] text-[#ccc] text-[12px] shadow-lg">
          Arrastra para medir · Esc para cerrar
        </div>
      )}
    </div>
  );
};
