import { useSignal } from "@preact/signals";
import { useEffect, useRef } from "preact/hooks";
import { HOVER_EDITOR_DRAG_THRESHOLD_PX, HOVER_EDITOR_PX_PER_STEP } from "~web/constants";
import { cn } from "~web/utils/helpers";
import { UnitMenu } from "./unit-menu";

interface EditableValueProps {
  value: string;
  onChange: (value: string) => void;
  fallbackNumber?: number;
  defaultUnit?: string;
  step?: number;
  min?: number;
  max?: number;
  isNumeric?: boolean;
  className?: string;
  units?: Array<string>;
  onUnitChange?: (unit: string) => string;
}

interface CssNumber {
  number: number;
  unit: string;
}

const CSS_NUMBER_PATTERN = /^(-?\d*\.?\d+)([a-z%]*)$/i;

const parseCssNumber = (value: string): CssNumber | null => {
  const match = value.trim().match(CSS_NUMBER_PATTERN);
  return match ? { number: Number.parseFloat(match[1]), unit: match[2] } : null;
};

export const formatCssValue = (value: string) => {
  const cssNumber = parseCssNumber(value);
  return cssNumber?.unit ? `${cssNumber.number} ${cssNumber.unit}` : value;
};

const roundToStep = (value: number) => Math.round(value * 100) / 100;

export const EditableValue = (props: EditableValueProps) => {
  const isEditing = useSignal(false);
  const draft = useSignal("");
  const isUnitMenuOpen = useSignal(false);
  const refInput = useRef<HTMLInputElement>(null);
  const step = props.step ?? 1;

  // oxlint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (isEditing.value) refInput.current?.select();
  }, [isEditing.value]);

  const clamp = (value: number) =>
    Math.min(
      props.max ?? Number.POSITIVE_INFINITY,
      Math.max(props.min ?? Number.NEGATIVE_INFINITY, value),
    );

  const getStart = (value: string): CssNumber => {
    const cssNumber = parseCssNumber(value);
    return cssNumber ?? { number: props.fallbackNumber ?? 0, unit: props.defaultUnit ?? "px" };
  };

  const getStepSize = (event: KeyboardEvent | PointerEvent) => {
    if (event.shiftKey) return step * 10;
    if (event.altKey) return step / 10;
    return step;
  };

  const startEditing = () => {
    draft.value = props.value;
    isEditing.value = true;
  };

  const handlePointerDown = (event: PointerEvent) => {
    if (isEditing.value) return;
    event.preventDefault();
    if (props.isNumeric === false) {
      startEditing();
      return;
    }
    const start = getStart(props.value);
    const startPointerX = event.clientX;
    let didDrag = false;

    const handlePointerMove = (moveEvent: PointerEvent) => {
      const deltaX = moveEvent.clientX - startPointerX;
      if (!didDrag && Math.abs(deltaX) < HOVER_EDITOR_DRAG_THRESHOLD_PX) return;
      didDrag = true;
      const steps = Math.round(deltaX / HOVER_EDITOR_PX_PER_STEP);
      const nextNumber = clamp(roundToStep(start.number + steps * getStepSize(moveEvent)));
      props.onChange(`${nextNumber}${start.unit}`);
    };
    const handlePointerUp = () => {
      document.removeEventListener("pointermove", handlePointerMove);
      document.removeEventListener("pointerup", handlePointerUp);
      if (!didDrag) startEditing();
    };
    document.addEventListener("pointermove", handlePointerMove);
    document.addEventListener("pointerup", handlePointerUp);
  };

  const commitDraft = () => {
    isEditing.value = false;
    if (draft.value.trim() && draft.value !== props.value) props.onChange(draft.value.trim());
  };

  const handleKeyDown = (event: KeyboardEvent) => {
    event.stopPropagation();
    if (event.key === "Enter") {
      commitDraft();
    } else if (event.key === "Escape") {
      isEditing.value = false;
    } else if (
      (event.key === "ArrowUp" || event.key === "ArrowDown") &&
      props.isNumeric !== false
    ) {
      event.preventDefault();
      const start = getStart(draft.value);
      const direction = event.key === "ArrowUp" ? 1 : -1;
      const nextValue = `${clamp(roundToStep(start.number + direction * getStepSize(event)))}${start.unit}`;
      draft.value = nextValue;
      props.onChange(nextValue);
    }
  };

  if (isEditing.value) {
    return (
      <input
        ref={refInput}
        value={draft.value}
        onInput={(event) => {
          draft.value = event.currentTarget.value;
        }}
        onKeyDown={handleKeyDown}
        onBlur={commitDraft}
        className={cn(
          "w-full min-w-0 px-1 rounded bg-[#141414] text-white outline-none font-semibold",
          props.className,
        )}
        style={{ border: "1px solid #c6f432" }}
      />
    );
  }

  const selectUnit = (unit: string) => {
    isUnitMenuOpen.value = false;
    const convertedValue = props.onUnitChange?.(unit);
    if (!convertedValue) return;
    props.onChange(convertedValue);
    if (unit === "calc") {
      draft.value = convertedValue;
      isEditing.value = true;
    }
  };

  if (props.units) {
    const cssNumber = parseCssNumber(props.value);
    const isCalc = props.value.startsWith("calc(");
    const currentUnit = cssNumber ? cssNumber.unit || "px" : isCalc ? "calc" : props.value;
    return (
      <span className={cn("relative inline-flex items-center min-w-0 rounded hover:bg-white/5", props.className)}>
        {cssNumber && (
          <span
            onPointerDown={handlePointerDown}
            title="Arrastra o haz click para editar"
            className="pl-1 font-semibold select-none cursor-ew-resize"
          >
            {cssNumber.number}
          </span>
        )}
        {isCalc && (
          <span
            onPointerDown={(event) => {
              event.preventDefault();
              startEditing();
            }}
            className="pl-1 truncate font-semibold cursor-text"
          >
            {props.value}
          </span>
        )}
        <button
          type="button"
          title="Cambiar unidad"
          aria-haspopup="listbox"
          aria-expanded={isUnitMenuOpen.value}
          onClick={() => {
            isUnitMenuOpen.value = !isUnitMenuOpen.value;
          }}
          className={cn(
            "px-1 rounded transition-colors",
            cssNumber || isCalc ? "text-[#888] hover:text-white" : "font-semibold text-white",
            isUnitMenuOpen.value && "text-[#c6f432]",
          )}
        >
          {currentUnit}
        </button>
        {isUnitMenuOpen.value && (
          <UnitMenu
            units={props.units}
            currentUnit={currentUnit}
            onSelect={selectUnit}
            onClose={() => {
              isUnitMenuOpen.value = false;
            }}
          />
        )}
      </span>
    );
  }

  return (
    <span
      onPointerDown={handlePointerDown}
      title={props.isNumeric === false ? "Click para editar" : "Arrastra o haz click para editar"}
      className={cn(
        "px-1 rounded font-semibold select-none hover:bg-white/10",
        props.isNumeric === false ? "cursor-text" : "cursor-ew-resize",
        props.className,
      )}
    >
      {formatCssValue(props.value)}
    </span>
  );
};
