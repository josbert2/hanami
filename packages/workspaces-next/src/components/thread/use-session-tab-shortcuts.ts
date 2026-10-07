import { useEffect, useRef, useState } from "react";
import { SESSION_TAB_NUMS_DELAY_MS } from "./thread-constants";

const DIGIT_CODE = /^Digit[1-9]$/;
const MODIFIER_KEYS = new Set(["Control", "Alt", "Meta", "AltGraph"]);

const isChord = (event: KeyboardEvent) => (event.ctrlKey || event.metaKey) && event.altKey && !event.shiftKey;

const isTypingTarget = (target: EventTarget | null) => target instanceof HTMLElement && (target.isContentEditable || target.matches("input, textarea, select"));

// Ctrl+Alt+1-9 (⌘⌥ on a Mac) jumps to a tab: 1–8 by position, 9 the last one. Holding the chord a moment shows the
// numbers on the tabs. On layouts where Ctrl+Alt is AltGr (Spanish: AltGr+2 types "@"), a chord that would type a
// character in a text field types it instead of jumping.
export const useSessionTabShortcuts = (onJump: (number: number) => void) => {
  const [isShowingNumbers, setIsShowingNumbers] = useState(false);
  const onJumpRef = useRef(onJump);
  onJumpRef.current = onJump;

  useEffect(() => {
    let timer = 0;
    const hide = () => {
      window.clearTimeout(timer);
      timer = 0;
      setIsShowingNumbers(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (MODIFIER_KEYS.has(event.key)) {
        if (isChord(event) && !timer) timer = window.setTimeout(() => setIsShowingNumbers(true), SESSION_TAB_NUMS_DELAY_MS);
        return;
      }
      if (!isChord(event) || !DIGIT_CODE.test(event.code)) return;
      if (isTypingTarget(event.target) && !/^[1-9]$/.test(event.key)) return;
      event.preventDefault();
      onJumpRef.current(Number(event.code.slice(5)));
    };
    const onKeyUp = (event: KeyboardEvent) => {
      if (!isChord(event)) hide();
    };
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", hide);
    return () => {
      hide();
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", hide);
    };
  }, []);

  return isShowingNumbers;
};
