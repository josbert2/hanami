import { useRef } from "react";
import { useNativeChange } from "./use-native-change";
import { rangeFill } from "./utils/range-fill";

interface RangeInputProps {
  id: string;
  min: number;
  max: number;
  step: number;
  value: number;
  onValue: (value: number) => void;
  onCommit?: () => void;
}

// A slider whose filled part follows its thumb (the legacy paintRangeFill, as --fill on the input).
export const RangeInput = ({ id, min, max, step, value, onValue, onCommit }: RangeInputProps) => {
  const inputRef = useRef<HTMLInputElement>(null);
  useNativeChange(inputRef, onCommit);
  return (
    <input
      type="range"
      id={id}
      ref={inputRef}
      min={min}
      max={max}
      step={step}
      value={value}
      style={{ "--fill": rangeFill(value, min, max) }}
      onChange={(event) => onValue(Number(event.target.value))}
    />
  );
};
