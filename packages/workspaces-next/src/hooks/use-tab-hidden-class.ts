import { useEffect } from "react";

// Animations stop when nobody can see them: the whole app pauses them while its tab is hidden. The desktop app's window
// coming back from the tray (or the screen waking) doesn't always fire visibilitychange, so focus and the first pointer
// movement check again: a class stuck on would leave every animation frozen.
export const useTabHiddenClass = () => {
  useEffect(() => {
    const sync = () => document.documentElement.classList.toggle("is-tab-hidden", document.hidden);
    document.addEventListener("visibilitychange", sync);
    window.addEventListener("focus", sync);
    window.addEventListener("pageshow", sync);
    window.addEventListener("pointermove", sync, { passive: true });
    return () => {
      document.removeEventListener("visibilitychange", sync);
      window.removeEventListener("focus", sync);
      window.removeEventListener("pageshow", sync);
      window.removeEventListener("pointermove", sync);
    };
  }, []);
};
