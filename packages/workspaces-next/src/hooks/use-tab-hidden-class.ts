import { useEffect } from "react";

// Animations stop when nobody can see them: the whole app pauses them while its tab is hidden.
export const useTabHiddenClass = () => {
  useEffect(() => {
    const onVisibility = () => document.documentElement.classList.toggle("is-tab-hidden", document.hidden);
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, []);
};
