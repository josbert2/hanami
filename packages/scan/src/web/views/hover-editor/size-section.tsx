import { cn } from "~web/utils/helpers";
import { EditableValue } from "./editable-value";

type SizeAxis = "width" | "height";

interface SizeSectionProps {
  readDeclared: (property: string) => string;
  readComputedNumber: (property: string) => number;
  editProperty: (property: string) => (value: string) => void;
  previewProperty: (property: string) => (value: string | null) => void;
}

interface SizePreset {
  label: string;
  value: string;
  title: string;
}

const SIZE_PRESETS: Record<SizeAxis, Array<SizePreset>> = {
  width: [
    { label: "Auto", value: "auto", title: "w-auto" },
    { label: "Fit", value: "fit-content", title: "w-fit" },
    { label: "Full", value: "100%", title: "w-full · 100%" },
    { label: "1/2", value: "50%", title: "w-1/2 · 50%" },
    { label: "Screen", value: "100vw", title: "w-screen · 100vw" },
  ],
  height: [
    { label: "Auto", value: "auto", title: "h-auto" },
    { label: "Fit", value: "fit-content", title: "h-fit" },
    { label: "Full", value: "100%", title: "h-full · 100%" },
    { label: "1/2", value: "50%", title: "h-1/2 · 50%" },
    { label: "Screen", value: "100vh", title: "h-screen · 100vh" },
  ],
};

const AXIS_LABELS: Record<SizeAxis, string> = { width: "Ancho", height: "Alto" };

const readSliderMax = (axis: SizeAxis) => (axis === "width" ? window.innerWidth : window.innerHeight);

const SizeRow = ({ axis, readDeclared, readComputedNumber, editProperty, previewProperty }: SizeSectionProps & { axis: SizeAxis }) => {
  const sizePx = Math.round(readComputedNumber(axis));
  const sliderMax = readSliderMax(axis);
  const declaredValue = readDeclared(axis);
  const fillPercent = (Math.min(sizePx, sliderMax) / sliderMax) * 100;
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center gap-2">
        <span className="w-11 shrink-0 text-[11px] text-white/60">{AXIS_LABELS[axis]}</span>
        <input
          type="range"
          min={0}
          max={sliderMax}
          step={1}
          value={sizePx}
          aria-label={AXIS_LABELS[axis]}
          onInput={(event) => editProperty(axis)(`${event.currentTarget.value}px`)}
          className="hover-editor-range flex-1"
          style={{ "--range-fill": `${fillPercent}%` }}
        />
        <div className="w-16 shrink-0">
          <EditableValue
            value={declaredValue || `${sizePx}px`}
            onChange={editProperty(axis)}
            fallbackNumber={sizePx}
            min={0}
          />
        </div>
      </div>
      <div className="flex gap-0.5 pl-[52px]">
        {SIZE_PRESETS[axis].map((sizePreset) => (
          <button
            key={sizePreset.label}
            type="button"
            title={sizePreset.title}
            onPointerEnter={() => previewProperty(axis)(sizePreset.value)}
            onPointerLeave={() => previewProperty(axis)(null)}
            onClick={() => {
              previewProperty(axis)(null);
              editProperty(axis)(sizePreset.value);
            }}
            className={cn(
              "flex-1 h-5 rounded text-[10px] transition-colors",
              declaredValue === sizePreset.value
                ? "bg-[#8e61e3]/25 text-[#cdb8ff]"
                : "text-[#777] hover:text-white hover:bg-[#1e1e1e]",
            )}
          >
            {sizePreset.label}
          </button>
        ))}
      </div>
    </div>
  );
};

export const SizeSection = (props: SizeSectionProps) => (
  <div className="flex flex-col gap-3">
    <SizeRow axis="width" {...props} />
    <SizeRow axis="height" {...props} />
    <div className="grid grid-cols-2 gap-2">
      {["min-width", "max-width", "min-height", "max-height"].map((property) => (
        <label key={property} className="flex items-center gap-1.5 min-w-0">
          <span className="w-14 shrink-0 text-[10.5px] text-white/50">{property.replace("-", " ")}</span>
          <EditableValue
            value={props.readDeclared(property) || "none"}
            onChange={props.editProperty(property)}
            fallbackNumber={props.readComputedNumber(property)}
            min={0}
          />
        </label>
      ))}
    </div>
  </div>
);
