import { useEffect, useState } from "react";

const MOCHI_GAP_PX = 12;
// Mochi hugs the thread's right edge (not the window's: with the side panel open, the thread ends at the panel).
const MOCHI_EDGE_PX = 14;
const DEFAULT_BUBBLE_PX = 52;
// Below this much room between the notice's center and the globe, the tabs' notice goes up over the globe instead.
const NOTICE_MIN_HALF_PX = 140;

// Where Mochi sits when it lives in the corner (Ajustes → Mochi → «Dónde vive Mochi» → Abajo a la derecha): in the
// thread's bottom-right corner, right against its edge, its bottom level with the input box's bottom. The composer stays
// centered; only when Mochi would land on the box (narrow window, side panel open) it gives up a strip on its right. The globe rises from there and opens above
// the whole composer, so it never covers the send button or the composer's notices; the last message and the tabs'
// notice make room for it.
const placeMochi = (main: HTMLElement, dock: HTMLElement) => {
  const composer = document.getElementById("composer");
  const box = composer?.querySelector<HTMLElement>(".composer-box");
  const island = dock.querySelector<HTMLElement>(":scope > .island");
  const isLiving = Boolean(island && !island.hidden);
  const thread = document.getElementById("thread");
  if (!composer || !box || !isLiving) {
    main.classList.remove("has-mochi-lane");
    main.style.removeProperty("--mochi-lane");
    for (const name of ["--mochi-dock-right", "--mochi-dock-bottom", "--mochi-globe-lift"]) main.style.removeProperty(name);
    thread?.classList.remove("is-globe-tight");
    return;
  }
  const bubble = parseFloat(getComputedStyle(dock).getPropertyValue("--island-bubble")) || DEFAULT_BUBBLE_PX;
  const lane = bubble + MOCHI_EDGE_PX + MOCHI_GAP_PX;
  // The composer's own side padding (the left one is never touched) says if Mochi already fits beside the box.
  const needsLane = parseFloat(getComputedStyle(composer).paddingLeft) < lane;
  main.classList.toggle("has-mochi-lane", needsLane);
  main.style.setProperty("--mochi-lane", `${lane}px`);

  const mainRect = main.getBoundingClientRect();
  const boxRect = box.getBoundingClientRect();
  const edge = (thread ?? composer).getBoundingClientRect().right;
  const mochiRight = edge - MOCHI_EDGE_PX;
  main.style.setProperty("--mochi-dock-right", `${Math.max(MOCHI_EDGE_PX, mainRect.right - mochiRight)}px`);
  main.style.setProperty("--mochi-dock-bottom", `${Math.max(0, mainRect.bottom - boxRect.bottom)}px`);
  // The globe hangs over the composer's top edge (its notices and queue included), never over the composer.
  const composerTop = composer.getBoundingClientRect().top + parseFloat(getComputedStyle(composer).paddingTop);
  main.style.setProperty("--mochi-globe-lift", `${Math.max(bubble, boxRect.bottom - composerTop)}px`);

  const globe = dock.querySelector<HTMLElement>(".island-globe");
  if (!thread || !globe) return;
  const threadRect = thread.getBoundingClientRect();
  // The globe is right-aligned with Mochi and stays on screen.
  globe.style.maxWidth = `${Math.max(0, mochiRight - mainRect.left - MOCHI_EDGE_PX)}px`;
  const globeLeft = mochiRight - globe.offsetWidth;
  const halfRoom = globeLeft - (threadRect.left + threadRect.width / 2);
  thread.style.setProperty("--mochi-globe-room", `${Math.max(0, halfRoom * 2 - MOCHI_GAP_PX * 2)}px`);
  thread.style.setProperty("--mochi-globe-h", `${globe.offsetHeight}px`);
  thread.classList.toggle("is-globe-tight", halfRoom < NOTICE_MIN_HALF_PX);
};

// The corner's anchor, like the legacy's: a zero-size .island-dock at the end of <main>, placed level with the composer
// (see placeMochi). It also holds the globe.
export const useIslandDock = () => {
  const [dock, setDock] = useState<HTMLDivElement | null>(null);
  useEffect(() => {
    const main = document.getElementById("main");
    if (!main) return;
    const element = document.createElement("div");
    element.className = "island-dock";
    main.append(element);
    setDock(element);

    let frame = 0;
    const observed = new Set<Element>();
    const place = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const composer = document.getElementById("composer");
        if (composer) main.style.setProperty("--composer-h", `${composer.offsetHeight}px`);
        // The composer, its box and the globe can be re-created: whatever is there now is watched.
        for (const target of [composer, composer?.querySelector(".composer-box"), element.querySelector(".island-globe"), element.querySelector(":scope > .island")]) {
          if (target && !observed.has(target)) {
            observed.add(target);
            resizeObserver.observe(target);
          }
        }
        placeMochi(main, element);
      });
    };
    const resizeObserver = new ResizeObserver(place);
    resizeObserver.observe(main);
    // The island shows, hides, moves in or out of the corner; the globe opens and closes.
    const mutationObserver = new MutationObserver(place);
    mutationObserver.observe(element, { childList: true, subtree: true, attributes: true, attributeFilter: ["hidden", "class"] });
    window.addEventListener("resize", place);
    place();
    return () => {
      cancelAnimationFrame(frame);
      resizeObserver.disconnect();
      mutationObserver.disconnect();
      window.removeEventListener("resize", place);
      element.remove();
      main.classList.remove("has-mochi-lane");
      setDock(null);
    };
  }, []);
  return dock;
};
