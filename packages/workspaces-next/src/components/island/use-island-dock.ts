import { useEffect, useState } from "react";

// The corner's anchor, like the legacy's: a zero-size .island-dock at the end of <main>, right above the composer
// (whose height it follows through --composer-h). It also holds the globe.
export const useIslandDock = () => {
  const [dock, setDock] = useState<HTMLDivElement | null>(null);
  useEffect(() => {
    const main = document.getElementById("main");
    if (!main) return;
    const element = document.createElement("div");
    element.className = "island-dock";
    main.append(element);
    setDock(element);
    const composer = document.getElementById("composer");
    const observer = new ResizeObserver(() => composer && main.style.setProperty("--composer-h", `${composer.offsetHeight}px`));
    if (composer) observer.observe(composer);
    return () => {
      observer.disconnect();
      element.remove();
      setDock(null);
    };
  }, []);
  return dock;
};
