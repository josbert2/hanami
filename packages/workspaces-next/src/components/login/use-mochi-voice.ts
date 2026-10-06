import { useCallback, useEffect, useRef, useState } from "react";
import { LOGIN_BUBBLE_MS } from "@/constants";

interface MochiVoice {
  line: string;
  isVisible: boolean;
  isPopping: boolean;
}

// Mochi's speech bubble: a line pops in and fades after a while, unless it should stay.
export const useMochiVoice = (initialLine: string) => {
  const [voice, setVoice] = useState<MochiVoice>({ line: initialLine, isVisible: true, isPopping: true });
  const hideTimer = useRef(0);

  const hide = useCallback(() => setVoice((current) => ({ ...current, isVisible: false })), []);
  const say = useCallback(
    (line: string, { stay = false }: { stay?: boolean } = {}) => {
      window.clearTimeout(hideTimer.current);
      setVoice({ line, isVisible: true, isPopping: false });
      requestAnimationFrame(() => setVoice({ line, isVisible: true, isPopping: true }));
      if (!stay) hideTimer.current = window.setTimeout(hide, LOGIN_BUBBLE_MS);
    },
    [hide],
  );

  useEffect(() => {
    hideTimer.current = window.setTimeout(hide, LOGIN_BUBBLE_MS);
    return () => window.clearTimeout(hideTimer.current);
  }, [hide]);

  return { voice, say, hide };
};
