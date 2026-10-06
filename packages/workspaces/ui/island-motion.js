// Island motion, ported from Coucou (windows/src/core/anim.ts + island.ts): the island grows on a SwiftUI-style
// spring (response 0.5, damping 0.72), shrinks on a 340 ms cubic-bezier(.45,0,.2,1) with no overshoot, and its
// width and corner radius re-spring whenever the content changes. When a run finishes, little sparks fall out
// from under the bar like Coucou's resting moods.

const RESPONSE = 0.5;
const DAMPING = 0.72;
const CLOSE_MS = 340;
const COMPACT = { w: 120, h: 30, r: 15 };
const DOCK_BUBBLE = 52;

const clamp = (value, low, high) => Math.max(low, Math.min(high, value));

const cubicBezier = (x1, y1, x2, y2) => {
  const cx = (t) => (1 - t) ** 2 * 3 * t * x1 + 3 * (1 - t) * t * t * x2 + t ** 3;
  const cy = (t) => (1 - t) ** 2 * 3 * t * y1 + 3 * (1 - t) * t * t * y2 + t ** 3;
  return (x) => {
    let low = 0;
    let high = 1;
    let t = x;
    for (let iteration = 0; iteration < 12; iteration++) {
      if (cx(t) < x) low = t;
      else high = t;
      t = (low + high) / 2;
    }
    return cy(t);
  };
};
const closeCurve = cubicBezier(0.45, 0, 0.2, 1);

// A value that springs when growing and follows the close curve when shrinking (Coucou's `Tracked`).
class Tracked {
  constructor(value) {
    this.value = value;
    this.target = value;
    this.velocity = 0;
    this.mode = "idle";
  }
  jump(value) {
    this.value = this.target = value;
    this.velocity = 0;
    this.mode = "idle";
  }
  springTo(value) {
    this.target = value;
    this.omega = (2 * Math.PI) / RESPONSE;
    this.mode = "spring";
  }
  curveTo(value, now) {
    this.from = this.value;
    this.target = value;
    this.start = now;
    this.velocity = 0;
    this.mode = "curve";
  }
  step(dt, now) {
    if (this.mode === "spring") {
      const steps = Math.max(1, Math.ceil(dt / (1 / 240)));
      const h = dt / steps;
      for (let index = 0; index < steps; index++) {
        const acceleration = this.omega ** 2 * (this.target - this.value) - 2 * DAMPING * this.omega * this.velocity;
        this.velocity += acceleration * h;
        this.value += this.velocity * h;
      }
      if (Math.abs(this.target - this.value) < 0.01 && Math.abs(this.velocity) < 0.05) this.jump(this.target);
    } else if (this.mode === "curve") {
      const progress = clamp((now - this.start) / CLOSE_MS, 0, 1);
      this.value = this.from + (this.target - this.from) * closeCurve(progress);
      if (progress >= 1) this.mode = "idle";
    }
  }
  get animating() {
    return this.mode !== "idle";
  }
}

const SPARK_COLORS = ["#F7B32B", "#FFFFFF", "#9DD4FF", "#FF4D6D"];
const sparkSvg = (size, color) => {
  const points = [];
  for (let index = 0; index < 10; index++) {
    const radius = index % 2 === 0 ? 11 : 11 * 0.3;
    const angle = (Math.PI / 5) * index - Math.PI / 2;
    points.push(`${(Math.cos(angle) * radius).toFixed(2)},${(Math.sin(angle) * radius).toFixed(2)}`);
  }
  return `<svg viewBox="-12 -12 24 24" width="${size}" height="${size}"><polygon points="${points.join(" ")}" fill="${color}"></polygon></svg>`;
};

/**
 * @param {HTMLElement} island  the bar (its size is driven here)
 * @param {HTMLElement} inner   the compact content, measured at its natural width
 * @param {HTMLElement} panel   the expanded content (Coucou's open island)
 */
export const createIslandMotion = (island, inner, panel) => {
  const width = new Tracked(COMPACT.w);
  const height = new Tracked(COMPACT.h);
  const radius = new Tracked(COMPACT.r);
  let isOpen = false;
  let isExpanded = false;
  const PANEL_RADIUS = 24;
  let frame = 0;
  let lastTime = 0;

  const apply = () => {
    island.style.width = `${width.value}px`;
    island.style.height = `${height.value}px`;
    island.style.borderRadius = `${radius.value}px`;
  };

  const tick = (now) => {
    const dt = Math.min(0.05, (now - lastTime) / 1000 || 1 / 60);
    lastTime = now;
    for (const tracked of [width, height, radius]) tracked.step(dt, now);
    apply();
    if (width.animating || height.animating || radius.animating) {
      frame = requestAnimationFrame(tick);
    } else {
      frame = 0;
      if (!isOpen) island.hidden = true;
    }
  };
  const run = () => {
    if (frame) return;
    lastTime = performance.now();
    frame = requestAnimationFrame(tick);
  };

  const targetSize = () => {
    // In the corner dock the parent is a zero-size anchor: measure against the chat column around it instead.
    const host = island.parentElement;
    const parentWidth = host?.clientWidth || host?.parentElement?.clientWidth || 800;
    if (isExpanded) {
      return { w: clamp(panel.scrollWidth, 320, Math.min(560, parentWidth - 32)), h: panel.scrollHeight, r: PANEL_RADIUS };
    }
    // In the corner it stays a round bubble whatever is going on; the words go in the globe above it.
    if (isDocked()) return { w: DOCK_BUBBLE, h: DOCK_BUBBLE, r: DOCK_BUBBLE / 2 };
    // Compact, it lives in the header's middle: never wider than ~half of it, so the title and buttons stay clear.
    // The water reminder carries two buttons, so it may grow a bit more.
    const maxWidth = island.dataset.state === "water" ? Math.min(470, parentWidth - 40) : Math.min(340, parentWidth * 0.42);
    const h = inner.scrollHeight;
    // At rest it is only Mochi, so it may be narrower than the usual pill.
    // At rest it is only Mochi: a full circle as wide as it is tall.
    if (island.dataset.state === "rest") return { w: 40, h: 40, r: 20 };
    // Measured at its natural width: in the header the content is capped to the pill so the activity can end in
    // "…", and measuring it capped would just read back the pill's current width and keep it stuck small.
    inner.classList.add("is-measuring");
    const natural = inner.scrollWidth;
    inner.classList.remove("is-measuring");
    return { w: clamp(natural, COMPACT.w, maxWidth), h, r: h / 2 };
  };
  const retarget = ({ shrinking = false } = {}) => {
    const { w, h, r } = targetSize();
    if (reducedMotion()) {
      width.jump(w);
      height.jump(h);
      radius.jump(r);
      apply();
      return;
    }
    if (shrinking) {
      const now = performance.now();
      width.curveTo(w, now);
      height.curveTo(h, now);
      radius.curveTo(r, now);
    } else {
      width.springTo(w);
      height.springTo(h);
      radius.springTo(r);
    }
    run();
  };

  const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const isDocked = () => Boolean(island.parentElement?.classList.contains("island-dock"));

  return {
    /** Open from the compact notch, or re-spring to fit new content. */
    show() {
      if (!isOpen) {
        isOpen = true;
        island.hidden = false;
        island.classList.add("is-open");
        if (!width.animating) {
          width.jump(COMPACT.w);
          height.jump(COMPACT.h);
          radius.jump(COMPACT.r);
          apply();
        }
      }
      // Not laid out yet (its header hidden): measure again on the next frame instead of locking in a 0 size.
      if (!inner.scrollHeight && island.dataset.state !== "rest" && !isDocked()) {
        requestAnimationFrame(() => isOpen && this.show());
        return;
      }
      const { w, h, r } = targetSize();
      const off = (tracked, value) => Math.abs(tracked.target - value) > 0.5 || (!tracked.animating && Math.abs(tracked.value - value) > 0.5);
      if (off(width, w) || off(height, h) || off(radius, r)) retarget();
    },
    /** Open into the full panel on the spring, or fold back into the pill on the close curve (Coucou's expand). */
    setExpanded(value) {
      if (value === isExpanded || !isOpen) return;
      isExpanded = value;
      island.classList.toggle("is-expanded", value);
      retarget({ shrinking: !value });
    },
    get expanded() {
      return isExpanded;
    },
    /** Shrink back to the notch on the close curve, then hide. */
    hide() {
      if (!isOpen) return;
      isOpen = false;
      isExpanded = false;
      island.classList.remove("is-open", "is-expanded");
      if (reducedMotion()) {
        island.hidden = true;
        return;
      }
      const now = performance.now();
      width.curveTo(COMPACT.w, now);
      height.curveTo(COMPACT.h, now);
      radius.curveTo(COMPACT.r, now);
      run();
    },
    /** Coucou's resting mood: sparks fall out from under the bar and fade. */
    celebrate(count = 7) {
      if (reducedMotion()) return;
      const host = island.parentElement;
      const islandRect = island.getBoundingClientRect();
      const hostRect = host.getBoundingClientRect();
      for (let index = 0; index < count; index++) {
        const particle = document.createElement("span");
        particle.className = "mood-p";
        const size = 7 + Math.random() * 6;
        particle.innerHTML = sparkSvg(size, SPARK_COLORS[index % SPARK_COLORS.length]);
        particle.style.left = `${islandRect.left - hostRect.left + 30 + Math.random() * (islandRect.width - 60)}px`;
        particle.style.top = `${islandRect.bottom - hostRect.top - 6}px`;
        particle.style.setProperty("--dx", `${(Math.random() - 0.5) * 60}px`);
        particle.style.setProperty("--dy", `${24 + Math.random() * 36}px`);
        particle.style.setProperty("--rot", `${(Math.random() - 0.5) * 220}deg`);
        particle.style.animationDelay = `${index * 70}ms`;
        host.append(particle);
        setTimeout(() => particle.remove(), 2200 + index * 70);
      }
    },
  };
};
