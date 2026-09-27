import { type Fiber, instrument, isCompositeFiber, traverseRenderedFibers } from "bippy";
import { changedProps, fiberKey, fiberName, stateChanged } from "./fiber-utils";

export interface RenderInfo {
  key: number;
  fiber: Fiber;
  name: string;
  phase: "mount" | "update";
  props: string[];
  state: boolean;
  parent: boolean;
}

export interface ComponentStats {
  name: string;
  count: number;
  last: RenderInfo | null;
  lastAt: number;
}

export interface SessionSummary {
  duration: number;
  commits: number;
  renders: number;
  fpsAvg: number;
  fpsMin: number;
  longFrames: number;
  top: Array<{ name: string; count: number; reasons: string }>;
}

type CommitListener = (renders: RenderInfo[]) => void;

const stats = new Map<number, ComponentStats>();
const listeners = new Set<CommitListener>();

interface Session {
  start: number;
  commits: number;
  renders: number;
  perComponent: Map<string, { count: number; reasons: Set<string> }>;
  frames: number[];
  lastFrame: number;
  raf: number;
}

let session: Session | null = null;

const reasonOf = (render: RenderInfo): string => {
  if (render.phase === "mount") return "mount";
  if (render.props.length) return `props: ${render.props.join(", ")}`;
  if (render.state) return "state";
  if (render.parent) return "padre";
  return "context";
};

const recordInSession = (renders: RenderInfo[]) => {
  if (!session) return;
  session.commits++;
  session.renders += renders.length;
  for (const render of renders) {
    const entry = session.perComponent.get(render.name) ?? { count: 0, reasons: new Set<string>() };
    entry.count++;
    entry.reasons.add(reasonOf(render));
    session.perComponent.set(render.name, entry);
  }
};

const onCommit = (root: Parameters<typeof traverseRenderedFibers>[0]) => {
  const renders: RenderInfo[] = [];
  const renderedKeys = new Set<number>();
  traverseRenderedFibers(root, (fiber, phase) => {
    if (phase === "unmount" || !isCompositeFiber(fiber)) return;
    const key = fiberKey(fiber);
    renderedKeys.add(key);
    renders.push({
      key,
      fiber,
      name: fiberName(fiber),
      phase,
      props: phase === "update" ? changedProps(fiber) : [],
      state: phase === "update" && stateChanged(fiber),
      parent: false,
    });
  });
  if (!renders.length) return;

  const now = performance.now();
  for (const render of renders) {
    // Si un ancestro también renderizó en este commit, el render viene en cascada.
    let parent = render.fiber.return;
    while (parent && !render.parent) {
      if (isCompositeFiber(parent) && renderedKeys.has(fiberKey(parent))) render.parent = true;
      parent = parent.return;
    }
    const entry = stats.get(render.key) ?? { name: render.name, count: 0, last: null, lastAt: 0 };
    entry.count++;
    entry.last = render;
    entry.lastAt = now;
    stats.set(render.key, entry);
  }

  recordInSession(renders);
  for (const listener of listeners) listener(renders);
};

let installed = false;

export const installTracker = () => {
  if (installed || typeof window === "undefined") return;
  installed = true;
  instrument({
    name: "react-lens",
    onCommitFiberRoot: (_rendererId, root) => onCommit(root),
  });
};

export const onRenders = (listener: CommitListener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export const getStats = (fiber: Fiber): ComponentStats | undefined => stats.get(fiberKey(fiber));

export const describeReason = reasonOf;

export const startSession = () => {
  if (session) cancelAnimationFrame(session.raf);
  const start = performance.now();
  const current: Session = {
    start,
    commits: 0,
    renders: 0,
    perComponent: new Map(),
    frames: [],
    lastFrame: start,
    raf: 0,
  };
  const tick = (time: number) => {
    current.frames.push(time - current.lastFrame);
    current.lastFrame = time;
    current.raf = requestAnimationFrame(tick);
  };
  current.raf = requestAnimationFrame(tick);
  session = current;
};

export const liveSession = () =>
  session ? { renders: session.renders, commits: session.commits, elapsed: performance.now() - session.start } : null;

export const endSession = (): SessionSummary | null => {
  const current = session;
  if (!current) return null;
  cancelAnimationFrame(current.raf);
  session = null;
  const frames = current.frames.slice(1);
  const avgFrame = frames.length ? frames.reduce((a, b) => a + b, 0) / frames.length : 16.7;
  const worstFrame = frames.length ? Math.max(...frames) : 16.7;
  return {
    duration: performance.now() - current.start,
    commits: current.commits,
    renders: current.renders,
    fpsAvg: Math.min(60, 1000 / avgFrame),
    fpsMin: Math.min(60, 1000 / worstFrame),
    longFrames: frames.filter((frame) => frame > 50).length,
    top: [...current.perComponent.entries()]
      .sort((a, b) => b[1].count - a[1].count)
      .slice(0, 6)
      .map(([name, entry]) => ({ name, count: entry.count, reasons: [...entry.reasons].join(" · ") })),
  };
};
