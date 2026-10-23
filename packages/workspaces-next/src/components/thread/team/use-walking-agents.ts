import { useEffect, useRef, useState } from "react";
import type { CharacterFacing } from "./team-characters";
import { findPath } from "./office-path";

// Slower than "Tú" (210 px/s): agents stroll between the couch and their desk.
const AGENT_SPEED_PX_S = 95;
const ARRIVED_PX = 2;
const MAX_STEP_S = 0.05;

interface Point {
  x: number;
  y: number;
}

export interface AgentTarget {
  number: number;
  left: number;
  top: number;
}

export interface AgentWalk {
  x: number;
  y: number;
  facing: CharacterFacing;
}

const facingOf = (deltaX: number, deltaY: number): CharacterFacing => (Math.abs(deltaX) > Math.abs(deltaY) ? (deltaX < 0 ? "left" : "right") : deltaY < 0 ? "up" : "down");

// Agents whose spot changed (couch → desk when they start, desk → couch when they finish) walk there along a path
// through the doors, like "Tú" on a double click. Returns where each walking agent is now; the rest stand at their spot.
export const useWalkingAgents = (targets: readonly AgentTarget[], canStand: (x: number, y: number) => boolean, width: number, height: number) => {
  const [walks, setWalks] = useState<Map<number, AgentWalk>>(() => new Map());
  const routes = useRef(new Map<number, Point[]>());
  const lastTargets = useRef(new Map<number, string>());
  const positions = useRef(new Map<number, Point>());
  const canStandRef = useRef(canStand);
  canStandRef.current = canStand;
  const key = targets.map((target) => `${target.number}:${target.left}:${target.top}`).join("|");

  useEffect(() => {
    let hasNewRoute = false;
    for (const target of targets) {
      const spot = `${target.left}:${target.top}`;
      const before = lastTargets.current.get(target.number);
      lastTargets.current.set(target.number, spot);
      const from = positions.current.get(target.number);
      if (before === undefined || !from) {
        positions.current.set(target.number, { x: target.left, y: target.top });
        continue;
      }
      if (before === spot) continue;
      const path = findPath(from, { x: target.left, y: target.top }, canStandRef.current, width, height) ?? [];
      // The spot itself may be on a couch or a chair (not standable): the last step goes onto it.
      routes.current.set(target.number, [...path, { x: target.left, y: target.top }]);
      hasNewRoute = true;
    }
    if (!hasNewRoute) return;
    let frame = 0;
    let last = performance.now();
    const step = (now: number) => {
      const seconds = Math.max(0, Math.min(MAX_STEP_S, (now - last) / 1000));
      last = now;
      const next = new Map<number, AgentWalk>();
      for (const [number, route] of routes.current) {
        const position = positions.current.get(number);
        const goal = route[0];
        if (!position || !goal) {
          routes.current.delete(number);
          continue;
        }
        const deltaX = goal.x - position.x;
        const deltaY = goal.y - position.y;
        const remaining = Math.hypot(deltaX, deltaY);
        const travel = AGENT_SPEED_PX_S * seconds;
        if (remaining <= Math.max(ARRIVED_PX, travel)) {
          positions.current.set(number, { x: goal.x, y: goal.y });
          route.shift();
        } else {
          positions.current.set(number, { x: position.x + (deltaX / remaining) * travel, y: position.y + (deltaY / remaining) * travel });
        }
        const now = positions.current.get(number) ?? goal;
        if (route.length) next.set(number, { ...now, facing: facingOf(deltaX, deltaY) });
        else routes.current.delete(number);
      }
      setWalks(next);
      if (routes.current.size) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [key, width, height]);

  return walks;
};
