import { useSignal } from "@preact/signals";
import { SPACING_PRESET_STEPS, SPACING_SCALE_STEP_PX } from "~web/constants";
import { cn } from "~web/utils/helpers";

type SpacingKind = "padding" | "margin";
type SpacingAxis = "all" | "x" | "y";

interface SpacingPresetsProps {
  editProperty: (property: string) => (value: string) => void;
}

interface ToggleOption<Value extends string> {
  value: Value;
  label: string;
  title: string;
}

const KIND_OPTIONS: Array<ToggleOption<SpacingKind>> = [
  { value: "padding", label: "Relleno", title: "Espacio de adentro (padding)" },
  { value: "margin", label: "Margen", title: "Espacio de afuera (margin)" },
];

const AXIS_OPTIONS: Array<ToggleOption<SpacingAxis>> = [
  { value: "all", label: "Todo", title: "Los cuatro lados" },
  { value: "x", label: "X", title: "Izquierda y derecha" },
  { value: "y", label: "Y", title: "Arriba y abajo" },
];

const AXIS_SIDES: Record<SpacingAxis, Array<string>> = {
  all: ["top", "right", "bottom", "left"],
  x: ["left", "right"],
  y: ["top", "bottom"],
};

const TAILWIND_AXIS_PREFIX: Record<SpacingAxis, string> = { all: "", x: "x", y: "y" };

const ToggleGroup = <Value extends string>(props: {
  options: Array<ToggleOption<Value>>;
  value: Value;
  onChange: (value: Value) => void;
}) => (
  <div className="flex gap-0.5 p-0.5 rounded bg-[#141414]" style={{ border: "1px solid #222" }}>
    {props.options.map((option) => (
      <button
        key={option.value}
        type="button"
        title={option.title}
        aria-pressed={props.value === option.value}
        onClick={() => props.onChange(option.value)}
        className={cn(
          "h-5 px-1.5 rounded-sm text-[10.5px] transition-colors",
          props.value === option.value ? "bg-white/[0.08] text-white" : "text-[#888] hover:text-white",
        )}
      >
        {option.label}
      </button>
    ))}
  </div>
);

export const SpacingPresets = ({ editProperty }: SpacingPresetsProps) => {
  const kind = useSignal<SpacingKind>("padding");
  const axis = useSignal<SpacingAxis>("all");

  const applyStep = (step: number) => {
    const value = `${step * SPACING_SCALE_STEP_PX}px`;
    for (const side of AXIS_SIDES[axis.value]) editProperty(`${kind.value}-${side}`)(value);
  };

  const tailwindPrefix = `${kind.value === "padding" ? "p" : "m"}${TAILWIND_AXIS_PREFIX[axis.value]}`;

  return (
    <div className="flex flex-col gap-1.5 pt-2.5">
      <div className="flex items-center justify-between gap-2">
        <ToggleGroup
          options={KIND_OPTIONS}
          value={kind.value}
          onChange={(nextKind) => {
            kind.value = nextKind;
          }}
        />
        <ToggleGroup
          options={AXIS_OPTIONS}
          value={axis.value}
          onChange={(nextAxis) => {
            axis.value = nextAxis;
          }}
        />
      </div>
      <div className="grid gap-1" style={{ gridTemplateColumns: `repeat(${SPACING_PRESET_STEPS.length}, minmax(0, 1fr))` }}>
        {SPACING_PRESET_STEPS.map((step) => (
          <button
            key={step}
            type="button"
            title={`${tailwindPrefix}-${step} · ${step * SPACING_SCALE_STEP_PX}px`}
            onClick={() => applyStep(step)}
            className="h-6 rounded bg-[#141414] text-[11px] text-[#ccc] hover:text-white hover:bg-[#1e1e1e]"
            style={{ border: "1px solid #222" }}
          >
            {step}
          </button>
        ))}
      </div>
    </div>
  );
};
