import { type RefObject, useEffect, useRef } from "react";

// React's onChange is the "input" event; this is the native "change", fired once a slider or color is let go.
export const useNativeChange = (elementRef: RefObject<HTMLInputElement | null>, onCommit: (() => void) | undefined) => {
  const commitRef = useRef(onCommit);
  commitRef.current = onCommit;

  useEffect(() => {
    const element = elementRef.current;
    if (!element) return;
    const commit = () => commitRef.current?.();
    element.addEventListener("change", commit);
    return () => element.removeEventListener("change", commit);
  }, [elementRef]);
};
