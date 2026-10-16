import type { KeyboardEvent } from "react";

const RADIO_STEPS: Record<string, number> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };

// Arrow keys inside a radiogroup: select the neighbour (wrapping) and move focus to it, like native radios.
export const handleRadioKeys = (event: KeyboardEvent<HTMLElement>, values: readonly string[], current: string | null, onSelect: (value: string) => void) => {
  const step = RADIO_STEPS[event.key];
  if (step === undefined || !values.length) return;
  event.preventDefault();
  const currentIndex = current === null ? -1 : values.indexOf(current);
  const nextValue = values[(currentIndex + step + values.length) % values.length];
  if (nextValue === undefined) return;
  onSelect(nextValue);
  event.currentTarget.querySelector<HTMLElement>(`[data-value="${CSS.escape(nextValue)}"]`)?.focus();
};
