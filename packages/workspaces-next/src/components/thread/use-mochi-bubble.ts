import { useCallback, useEffect, useRef, useState } from "react";
import { MOCHI_BUBBLE_LEAVE_MS, MOCHI_BUBBLE_MS, MOCHI_TYPE_CHAR_MS } from "./thread-constants";

export interface MochiBubble {
  text: string;
  isHidden: boolean;
  isLeaving: boolean;
  playId: number;
}

// Mochi talks: a comic bubble that pops in, types itself out and leaves.
export const useMochiBubble = () => {
  const [bubble, setBubble] = useState<MochiBubble>({ text: "", isHidden: true, isLeaving: false, playId: 0 });
  const bubbleTimerRef = useRef(0);
  const typeTimerRef = useRef(0);

  const clearTimers = () => {
    window.clearTimeout(bubbleTimerRef.current);
    window.clearInterval(typeTimerRef.current);
  };
  useEffect(() => clearTimers, []);

  const say = useCallback((text: string, durationMs = MOCHI_BUBBLE_MS) => {
    clearTimers();
    setBubble((current) => ({ text: "", isHidden: false, isLeaving: false, playId: current.playId + 1 }));
    let typedChars = 0;
    typeTimerRef.current = window.setInterval(() => {
      typedChars += 1;
      setBubble((current) => ({ ...current, text: text.slice(0, typedChars) }));
      if (typedChars >= text.length) window.clearInterval(typeTimerRef.current);
    }, MOCHI_TYPE_CHAR_MS);
    bubbleTimerRef.current = window.setTimeout(
      () => {
        setBubble((current) => ({ ...current, isLeaving: true }));
        bubbleTimerRef.current = window.setTimeout(() => setBubble((current) => ({ ...current, isHidden: true })), MOCHI_BUBBLE_LEAVE_MS);
      },
      durationMs + text.length * MOCHI_TYPE_CHAR_MS,
    );
  }, []);

  return { bubble, say };
};
