import { type AnimationEvent, useCallback, useEffect, useState } from "react";
import { shownItemIds } from "./stream/stream-registry";

// Only what you haven't seen yet plays its entrance (a fold reopened doesn't); the class goes once it has landed.
export const useEnterClass = (id: string) => {
  const [isEntering, setIsEntering] = useState(() => !shownItemIds.has(id));
  useEffect(() => {
    shownItemIds.add(id);
  }, [id]);
  const onAnimationEnd = useCallback((event: AnimationEvent) => {
    if (event.target === event.currentTarget) setIsEntering(false);
  }, []);
  return { enterClass: isEntering ? " enter" : "", onAnimationEnd };
};
