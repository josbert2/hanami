import {
  BISECTION_STEPS,
  CLOSE_CURVE,
  CLOSE_MS,
  COMPACT_SIZE,
  DOCK_BUBBLE_PX,
  FALLBACK_FRAME_SECONDS,
  FALLBACK_PARENT_WIDTH_PX,
  MAX_FRAME_SECONDS,
  PANEL_MAX_WIDTH_PX,
  PANEL_MIN_WIDTH_PX,
  PANEL_RADIUS_PX,
  PANEL_SIDE_ROOM_PX,
  PILL_MAX_SHARE,
  PILL_MAX_WIDTH_PX,
  REST_SIZE,
  RETARGET_THRESHOLD_PX,
  SETTLE_DISTANCE_PX,
  SETTLE_VELOCITY,
  SPARK_COLORS,
  SPARK_COUNT,
  SPARK_DRIFT_PX,
  SPARK_EDGE_PX,
  SPARK_EXTRA_PX,
  SPARK_FALL_EXTRA_PX,
  SPARK_FALL_MIN_PX,
  SPARK_INNER_SHARE,
  SPARK_LIFETIME_MS,
  SPARK_LIFT_PX,
  SPARK_MIN_PX,
  SPARK_POINTS,
  SPARK_RADIUS,
  SPARK_SPIN_DEG,
  SPARK_STAGGER_MS,
  SPRING_DAMPING,
  SPRING_RESPONSE_SECONDS,
  SPRING_STEP_SECONDS,
  WATER_MAX_WIDTH_PX,
  WATER_SIDE_ROOM_PX,
} from "./island-constants";

// Island motion, ported from Coucou (windows/src/core/anim.ts + island.ts) through the legacy island-motion.js: the
// island grows on a SwiftUI-style spring (response 0.5, damping 0.72), shrinks on a 340 ms cubic-bezier(.45,0,.2,1)
// with no overshoot, and its width and corner radius re-spring whenever the content changes. It drives the element's
// inline size and its is-open / is-expanded classes directly, so React never re-renders per frame.

interface Size {
  width: number;
  height: number;
  radius: number;
}

interface Tracked {
  value: number;
  target: number;
  velocity: number;
  mode: "idle" | "spring" | "curve";
  from: number;
  startedAt: number;
}

export interface IslandMotion {
  show: () => void;
  hide: () => void;
  setExpanded: (isExpanded: boolean) => void;
  isExpanded: () => boolean;
  celebrate: () => void;
  destroy: () => void;
}

const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value));

const cubicBezier = (x1: number, y1: number, x2: number, y2: number) => {
  const curveX = (progress: number) => (1 - progress) ** 2 * 3 * progress * x1 + 3 * (1 - progress) * progress * progress * x2 + progress ** 3;
  const curveY = (progress: number) => (1 - progress) ** 2 * 3 * progress * y1 + 3 * (1 - progress) * progress * progress * y2 + progress ** 3;
  return (x: number) => {
    let low = 0;
    let high = 1;
    let progress = x;
    for (let iteration = 0; iteration < BISECTION_STEPS; iteration++) {
      if (curveX(progress) < x) low = progress;
      else high = progress;
      progress = (low + high) / 2;
    }
    return curveY(progress);
  };
};
const closeCurve = cubicBezier(...CLOSE_CURVE);
const SPRING_OMEGA = (2 * Math.PI) / SPRING_RESPONSE_SECONDS;

const createTracked = (value: number): Tracked => ({ value, target: value, velocity: 0, mode: "idle", from: value, startedAt: 0 });
const jump = (tracked: Tracked, value: number) => Object.assign(tracked, { value, target: value, velocity: 0, mode: "idle" });
const springTo = (tracked: Tracked, value: number) => Object.assign(tracked, { target: value, mode: "spring" });
const curveTo = (tracked: Tracked, value: number, now: number) => Object.assign(tracked, { from: tracked.value, target: value, startedAt: now, velocity: 0, mode: "curve" });
const isAnimating = (tracked: Tracked) => tracked.mode !== "idle";
const step = (tracked: Tracked, elapsedSeconds: number, now: number) => {
  if (tracked.mode === "spring") {
    const steps = Math.max(1, Math.ceil(elapsedSeconds / SPRING_STEP_SECONDS));
    const stepSeconds = elapsedSeconds / steps;
    for (let index = 0; index < steps; index++) {
      const acceleration = SPRING_OMEGA ** 2 * (tracked.target - tracked.value) - 2 * SPRING_DAMPING * SPRING_OMEGA * tracked.velocity;
      tracked.velocity += acceleration * stepSeconds;
      tracked.value += tracked.velocity * stepSeconds;
    }
    if (Math.abs(tracked.target - tracked.value) < SETTLE_DISTANCE_PX && Math.abs(tracked.velocity) < SETTLE_VELOCITY) jump(tracked, tracked.target);
  } else if (tracked.mode === "curve") {
    const progress = clamp((now - tracked.startedAt) / CLOSE_MS, 0, 1);
    tracked.value = tracked.from + (tracked.target - tracked.from) * closeCurve(progress);
    if (progress >= 1) tracked.mode = "idle";
  }
};

const sparkSvg = (sizePx: number, color: string) => {
  const points: string[] = [];
  for (let index = 0; index < SPARK_POINTS; index++) {
    const radius = index % 2 === 0 ? SPARK_RADIUS : SPARK_RADIUS * SPARK_INNER_SHARE;
    const angle = (Math.PI / (SPARK_POINTS / 2)) * index - Math.PI / 2;
    points.push(`${(Math.cos(angle) * radius).toFixed(2)},${(Math.sin(angle) * radius).toFixed(2)}`);
  }
  return `<svg viewBox="-12 -12 24 24" width="${sizePx}" height="${sizePx}"><polygon points="${points.join(" ")}" fill="${color}"></polygon></svg>`;
};

const prefersReducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export const createIslandMotion = (island: HTMLElement, inner: HTMLElement, panel: HTMLElement): IslandMotion => {
  const width = createTracked(COMPACT_SIZE.width);
  const height = createTracked(COMPACT_SIZE.height);
  const radius = createTracked(COMPACT_SIZE.radius);
  const allTracked = [width, height, radius];
  let isOpen = false;
  let isExpanded = false;
  let frameId = 0;
  let lastTime = 0;

  const apply = () => {
    island.style.width = `${width.value}px`;
    island.style.height = `${height.value}px`;
    island.style.borderRadius = `${radius.value}px`;
  };
  const isDocked = () => Boolean(island.parentElement?.classList.contains("island-dock"));

  const tick = (now: number) => {
    const elapsedSeconds = Math.min(MAX_FRAME_SECONDS, (now - lastTime) / 1000 || FALLBACK_FRAME_SECONDS);
    lastTime = now;
    for (const tracked of allTracked) step(tracked, elapsedSeconds, now);
    apply();
    if (allTracked.some(isAnimating)) {
      frameId = requestAnimationFrame(tick);
      return;
    }
    frameId = 0;
    if (!isOpen) island.hidden = true;
  };
  const run = () => {
    if (frameId) return;
    lastTime = performance.now();
    frameId = requestAnimationFrame(tick);
  };

  const targetSize = (): Size => {
    // In the corner dock the parent is a zero-size anchor: measure against the chat column around it instead.
    const host = island.parentElement;
    const parentWidth = host?.clientWidth || host?.parentElement?.clientWidth || FALLBACK_PARENT_WIDTH_PX;
    if (isExpanded) return { width: clamp(panel.scrollWidth, PANEL_MIN_WIDTH_PX, Math.min(PANEL_MAX_WIDTH_PX, parentWidth - PANEL_SIDE_ROOM_PX)), height: panel.scrollHeight, radius: PANEL_RADIUS_PX };
    if (isDocked()) return { width: DOCK_BUBBLE_PX, height: DOCK_BUBBLE_PX, radius: DOCK_BUBBLE_PX / 2 };
    // Compact, it lives in the header's middle: never wider than ~half of it, so the title and buttons stay clear.
    const maxWidth = island.dataset.state === "water" ? Math.min(WATER_MAX_WIDTH_PX, parentWidth - WATER_SIDE_ROOM_PX) : Math.min(PILL_MAX_WIDTH_PX, parentWidth * PILL_MAX_SHARE);
    const innerHeight = inner.scrollHeight;
    if (island.dataset.state === "rest") return REST_SIZE;
    // Measured at its natural width: measuring it capped would read back the pill's current width and keep it small.
    inner.classList.add("is-measuring");
    const naturalWidth = inner.scrollWidth;
    inner.classList.remove("is-measuring");
    return { width: clamp(naturalWidth, COMPACT_SIZE.width, maxWidth), height: innerHeight, radius: innerHeight / 2 };
  };

  const retarget = ({ isShrinking = false } = {}) => {
    const size = targetSize();
    if (prefersReducedMotion()) {
      jump(width, size.width);
      jump(height, size.height);
      jump(radius, size.radius);
      apply();
      return;
    }
    if (isShrinking) {
      const now = performance.now();
      curveTo(width, size.width, now);
      curveTo(height, size.height, now);
      curveTo(radius, size.radius, now);
    } else {
      springTo(width, size.width);
      springTo(height, size.height);
      springTo(radius, size.radius);
    }
    run();
  };

  const show = () => {
    if (!isOpen) {
      isOpen = true;
      island.hidden = false;
      island.classList.add("is-open");
      if (!isAnimating(width)) {
        jump(width, COMPACT_SIZE.width);
        jump(height, COMPACT_SIZE.height);
        jump(radius, COMPACT_SIZE.radius);
        apply();
      }
    }
    // Not laid out yet (its header hidden): measure again on the next frame instead of locking in a 0 size.
    if (!inner.scrollHeight && island.dataset.state !== "rest" && !isDocked()) {
      requestAnimationFrame(() => isOpen && show());
      return;
    }
    const size = targetSize();
    const isOff = (tracked: Tracked, value: number) => Math.abs(tracked.target - value) > RETARGET_THRESHOLD_PX || (!isAnimating(tracked) && Math.abs(tracked.value - value) > RETARGET_THRESHOLD_PX);
    if (isOff(width, size.width) || isOff(height, size.height) || isOff(radius, size.radius)) retarget();
  };

  return {
    show,
    setExpanded: (nextExpanded) => {
      if (nextExpanded === isExpanded || !isOpen) return;
      isExpanded = nextExpanded;
      island.classList.toggle("is-expanded", nextExpanded);
      retarget({ isShrinking: !nextExpanded });
    },
    isExpanded: () => isExpanded,
    hide: () => {
      if (!isOpen) return;
      isOpen = false;
      isExpanded = false;
      island.classList.remove("is-open", "is-expanded");
      if (prefersReducedMotion()) {
        island.hidden = true;
        return;
      }
      const now = performance.now();
      curveTo(width, COMPACT_SIZE.width, now);
      curveTo(height, COMPACT_SIZE.height, now);
      curveTo(radius, COMPACT_SIZE.radius, now);
      run();
    },
    // Coucou's resting mood: sparks fall out from under the bar and fade.
    celebrate: () => {
      const host = island.parentElement;
      if (prefersReducedMotion() || !host) return;
      const islandRect = island.getBoundingClientRect();
      const hostRect = host.getBoundingClientRect();
      for (let index = 0; index < SPARK_COUNT; index++) {
        const particle = document.createElement("span");
        particle.className = "mood-p";
        particle.innerHTML = sparkSvg(SPARK_MIN_PX + Math.random() * SPARK_EXTRA_PX, SPARK_COLORS[index % SPARK_COLORS.length] ?? "#FFFFFF");
        particle.style.left = `${islandRect.left - hostRect.left + SPARK_EDGE_PX + Math.random() * (islandRect.width - SPARK_EDGE_PX * 2)}px`;
        particle.style.top = `${islandRect.bottom - hostRect.top - SPARK_LIFT_PX}px`;
        particle.style.setProperty("--dx", `${(Math.random() - 0.5) * SPARK_DRIFT_PX}px`);
        particle.style.setProperty("--dy", `${SPARK_FALL_MIN_PX + Math.random() * SPARK_FALL_EXTRA_PX}px`);
        particle.style.setProperty("--rot", `${(Math.random() - 0.5) * SPARK_SPIN_DEG}deg`);
        particle.style.animationDelay = `${index * SPARK_STAGGER_MS}ms`;
        host.append(particle);
        window.setTimeout(() => particle.remove(), SPARK_LIFETIME_MS + index * SPARK_STAGGER_MS);
      }
    },
    destroy: () => cancelAnimationFrame(frameId),
  };
};
