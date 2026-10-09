// The decorative loops (crown glint, minimap sheen, Mochi's bob, the working band…) only run while you can see them:
// they pause while Workspaces isn't in front (another window has the focus, or the tab or the desktop app is hidden)
// and, in front, while their element is scrolled out of view. As long as any of them runs the page paints 60 frames a
// second, which costs about a third of a CPU core even when nothing changes. Only infinite animations stop, so
// entrances and their animationend handlers keep working.
const RECHECK_MS = 2000;

const isInfinite = (animation: Animation) => animation.effect?.getComputedTiming().iterations === Infinity;
const targetOf = (animation: Animation) => {
  const target = animation.effect instanceof KeyframeEffect ? animation.effect.target : null;
  return target instanceof Element ? target : null;
};

export const startCalmAnimations = () => {
  const paused = new Set<Animation>();
  const observed = new WeakSet<Element>();
  const offscreen = new WeakSet<Element>();
  let isAway = false;

  const shouldRun = (target: Element) => !isAway && !offscreen.has(target);

  const sync = () => {
    for (const animation of document.getAnimations()) {
      if (!isInfinite(animation)) continue;
      const target = targetOf(animation);
      if (!target) continue;
      if (!observed.has(target)) {
        observed.add(target);
        visibility.observe(target);
      }
      if (animation.playState === "running" && !shouldRun(target)) {
        animation.pause();
        paused.add(animation);
      } else if (animation.playState === "paused" && paused.has(animation) && shouldRun(target)) {
        animation.play();
        paused.delete(animation);
      }
    }
    // Animations whose element left the page are dropped, so the set doesn't keep them alive.
    for (const animation of paused) if (!targetOf(animation)?.isConnected) paused.delete(animation);
  };

  const visibility = new IntersectionObserver((observations) => {
    for (const observation of observations) {
      if (observation.isIntersecting) offscreen.delete(observation.target);
      else offscreen.add(observation.target);
    }
    sync();
  });

  const onPresenceChange = () => {
    isAway = document.visibilityState !== "visible" || !document.hasFocus();
    sync();
  };

  // New loops (a run finishing, a new badge) are picked up on the next pass.
  const timer = window.setInterval(sync, RECHECK_MS);
  window.addEventListener("blur", onPresenceChange);
  window.addEventListener("focus", onPresenceChange);
  document.addEventListener("visibilitychange", onPresenceChange);
  onPresenceChange();
  return () => {
    window.clearInterval(timer);
    window.removeEventListener("blur", onPresenceChange);
    window.removeEventListener("focus", onPresenceChange);
    document.removeEventListener("visibilitychange", onPresenceChange);
    visibility.disconnect();
    for (const animation of paused) animation.play();
    paused.clear();
  };
};
