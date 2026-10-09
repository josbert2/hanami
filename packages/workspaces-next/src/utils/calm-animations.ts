// While Workspaces isn't in front (another window has the focus, or the tab or the desktop app is hidden), the
// decorative loops (crown glint, minimap sheen, Mochi's bob, the working band…) pause: as long as any of them runs the
// page paints 60 frames a second, which costs about a third of a CPU core even when nothing changes. Only infinite
// animations stop, so entrances and their animationend handlers keep working. Back in front, they all resume.
const RECHECK_MS = 2000;

const isInfinite = (animation: Animation) => animation.effect?.getComputedTiming().iterations === Infinity;

export const startCalmAnimations = () => {
  const paused = new Set<Animation>();
  let timer = 0;

  const pauseLoops = () => {
    for (const animation of document.getAnimations()) {
      if (animation.playState === "running" && isInfinite(animation)) {
        animation.pause();
        paused.add(animation);
      }
    }
  };

  const update = () => {
    const isAway = document.visibilityState !== "visible" || !document.hasFocus();
    window.clearInterval(timer);
    if (isAway) {
      pauseLoops();
      // Loops that start while away (a run finishing, a new badge) are caught on the next pass.
      timer = window.setInterval(pauseLoops, RECHECK_MS);
      return;
    }
    for (const animation of paused) if (animation.playState === "paused") animation.play();
    paused.clear();
  };

  window.addEventListener("blur", update);
  window.addEventListener("focus", update);
  document.addEventListener("visibilitychange", update);
  update();
  return () => {
    window.removeEventListener("blur", update);
    window.removeEventListener("focus", update);
    document.removeEventListener("visibilitychange", update);
    window.clearInterval(timer);
  };
};
