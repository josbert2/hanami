import { useEffect, useRef } from "react";

interface LimitInputProps {
  value: number;
  min: number;
  max: number;
  step?: number;
  limit: "maxSessions" | "timeoutSec";
  onCommit: (value: number) => void;
}

// Saves on the native "change" (blur, Enter or the arrows), not on every keystroke like React's onChange.
export const LimitInput = ({ value, min, max, step, limit, onCommit }: LimitInputProps) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const commitRef = useRef(onCommit);
  commitRef.current = onCommit;
  useEffect(() => {
    const input = inputRef.current;
    if (!input) return;
    const commit = () => commitRef.current(Number(input.value));
    input.addEventListener("change", commit);
    return () => input.removeEventListener("change", commit);
  }, []);
  useEffect(() => {
    if (inputRef.current && inputRef.current !== document.activeElement)
      inputRef.current.value = String(value);
  }, [value]);
  return (
    <input
      ref={inputRef}
      type="number"
      min={min}
      max={max}
      step={step}
      className="adoc-input is-num"
      data-mentor-limit={limit}
      defaultValue={value}
    />
  );
};
