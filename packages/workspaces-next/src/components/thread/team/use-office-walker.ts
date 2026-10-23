import { useEffect, useRef, useState } from "react";
import type { StudioSolid } from "./team-studio";
import type { OfficeLayout } from "./team-office-layout";
import { RUN_MULTIPLIER, speedOf, useVehicleStore } from "./team-vehicles";
import { findPath } from "./office-path";

export type WalkerFacing = "up" | "down" | "left" | "right";

export interface WalkerPosition {
  x: number;
  y: number;
  facing: WalkerFacing;
  isMoving: boolean;
}

const AVATAR_PX = 64;
const EDGE_PX = 24;
const MAX_STEP_S = 0.05;
const ARRIVED_PX = 4;
const roundPx = (value: number) => Math.round(value * 100) / 100;
const KEY_DIRECTIONS: Record<string, [number, number]> = {
  ArrowUp: [0, -1], w: [0, -1], W: [0, -1],
  ArrowDown: [0, 1], s: [0, 1], S: [0, 1],
  ArrowLeft: [-1, 0], a: [-1, 0], A: [-1, 0],
  ArrowRight: [1, 0], d: [1, 0], D: [1, 0],
};

// Only a field of the office itself (its chat) holds the arrows back: the session's composer behind it may keep the
// focus when the office opens, and that must not stop you from walking.
const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement && Boolean(target.closest(".tof-page")) && (Boolean(target.closest("input, textarea, select")) || target.isContentEditable);
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

// Only the feet collide (a small box at the bottom of the sprite), so the head may overlap a wall or a desk behind it.
const FEET = { left: 18, top: 48, width: 28, height: 14 };
// The car's wheels: as wide as the car (drawn centred on "Tú", its wheels a little below the feet).
const CAR_FEET = { left: -24, top: 50, width: 112, height: 22 };
const feetNow = () => (useVehicleStore.getState().vehicle === "car" ? CAR_FEET : FEET);
const overlapsAny = (solids: readonly StudioSolid[], left: number, top: number, feet: typeof FEET) =>
  solids.some(([solidLeft, solidTop, width, height]) => left < solidLeft + width && left + feet.width > solidLeft && top < solidTop + height && top + feet.height > solidTop);
const hitsSolid = (layout: OfficeLayout, x: number, y: number, extraSolids: readonly StudioSolid[]) => {
  const feet = feetNow();
  return layout.isBlocked(x + feet.left, y + feet.top, feet.width, feet.height) || overlapsAny(extraSolids, x + feet.left, y + feet.top, feet);
};

// Whether someone on foot (an agent, or "Tú" walking) fits standing at x, y: what the agents' paths are made of.
export const canStandAt = (layout: OfficeLayout, extraSolids: readonly StudioSolid[], x: number, y: number) =>
  x >= EDGE_PX && y >= EDGE_PX && x <= layout.width - EDGE_PX - AVATAR_PX && y <= layout.height - EDGE_PX - AVATAR_PX &&
  !layout.isBlocked(x + FEET.left, y + FEET.top, FEET.width, FEET.height) && !overlapsAny(extraSolids, x + FEET.left, y + FEET.top, FEET);

// One axis at a time, so walking diagonally into a wall slides along it instead of stopping dead. A position that
// already overlaps something (an old saved spot) may always move, so you can't get stuck inside furniture.
const walkTo = (layout: OfficeLayout, current: WalkerPosition, nextX: number, nextY: number, extraSolids: readonly StudioSolid[]) => {
  const isStuck = hitsSolid(layout, current.x, current.y, extraSolids);
  const x = isStuck || !hitsSolid(layout, nextX, current.y, extraSolids) ? nextX : current.x;
  const y = isStuck || !hitsSolid(layout, x, nextY, extraSolids) ? nextY : current.y;
  return { x, y };
};

// "Tú" walks the office with the arrows or WASD (Gather-style), only while no text field has the focus. extraSolids
// are the objects placed with the Estudio.
export const useOfficeWalker = (layout: OfficeLayout, extraSolids: readonly StudioSolid[]) => {
  const extraSolidsRef = useRef(extraSolids);
  extraSolidsRef.current = extraSolids;
  const layoutRef = useRef(layout);
  layoutRef.current = layout;
  const startOf = (officeLayout: OfficeLayout): WalkerPosition => ({ ...officeLayout.meStart, facing: "up", isMoving: false });
  const [position, setPosition] = useState<WalkerPosition>(() => startOf(layout));
  // Another office plan: start again at its entrance.
  const [layoutId, setLayoutId] = useState(layout.id);
  if (layoutId !== layout.id) {
    setLayoutId(layout.id);
    setPosition(startOf(layout));
  }
  const pressed = useRef(new Set<string>());
  const isRunning = useRef(false);
  const frame = useRef(0);
  const lastTime = useRef(0);
  // Where a double click sent you: the waypoints of a path around the furniture, walked one after another.
  const waypoints = useRef<{ x: number; y: number }[]>([]);
  const positionRef = useRef(position);
  positionRef.current = position;
  const startLoop = useRef<() => void>(() => {});

  useEffect(() => {
    const step = (now: number) => {
      // The first frame can be stamped before the loop started: never step backwards.
      const seconds = Math.max(0, Math.min(MAX_STEP_S, (now - lastTime.current) / 1000));
      lastTime.current = now;
      let deltaX = 0;
      let deltaY = 0;
      for (const key of pressed.current) {
        const direction = KEY_DIRECTIONS[key];
        if (!direction) continue;
        deltaX += direction[0];
        deltaY += direction[1];
      }
      const length = Math.hypot(deltaX, deltaY);
      const distance = speedOf(useVehicleStore.getState().vehicle) * (isRunning.current ? RUN_MULTIPLIER : 1) * seconds;
      if (length) waypoints.current = [];
      const goal = waypoints.current[0];
      if (!length && goal) {
        setPosition((current) => {
          const towardX = goal.x - current.x;
          const towardY = goal.y - current.y;
          const remaining = Math.hypot(towardX, towardY);
          if (remaining < ARRIVED_PX) {
            // Land exactly on the waypoint: the path was checked on those points, a pixel off can rub a corner.
            waypoints.current = waypoints.current.slice(1);
            const landed = hitsSolid(layoutRef.current, goal.x, goal.y, extraSolidsRef.current) ? current : { ...current, x: goal.x, y: goal.y };
            return waypoints.current.length ? landed : { ...landed, isMoving: false };
          }
          const travel = Math.min(remaining, distance);
          const officeLayout = layoutRef.current;
          // Rounded: float drift (768.0000000035) would otherwise rub against furniture edges and stall.
          const next = walkTo(officeLayout, current, roundPx(current.x + (towardX / remaining) * travel), roundPx(current.y + (towardY / remaining) * travel), extraSolidsRef.current);
          const didMove = next.x !== current.x || next.y !== current.y;
          if (!didMove && travel > 0) waypoints.current = [];
          const facing = Math.abs(towardX) > Math.abs(towardY) ? (towardX < 0 ? "left" : "right") : towardY < 0 ? "up" : "down";
          return { ...next, facing, isMoving: didMove };
        });
        frame.current = requestAnimationFrame(step);
        return;
      }
      if (!length) {
        setPosition((current) => (current.isMoving ? { ...current, isMoving: false } : current));
        frame.current = 0;
        return;
      }
      setPosition((current) => {
        const officeLayout = layoutRef.current;
        const next = walkTo(
          officeLayout,
          current,
          clamp(current.x + (deltaX / length) * distance, EDGE_PX, officeLayout.width - EDGE_PX - AVATAR_PX),
          clamp(current.y + (deltaY / length) * distance, EDGE_PX, officeLayout.height - EDGE_PX - AVATAR_PX),
          extraSolidsRef.current,
        );
        return { ...next, facing: deltaY < 0 ? "up" : deltaY > 0 ? "down" : deltaX < 0 ? "left" : deltaX > 0 ? "right" : current.facing, isMoving: next.x !== current.x || next.y !== current.y };
      });
      frame.current = requestAnimationFrame(step);
    };
    startLoop.current = () => {
      if (frame.current) return;
      lastTime.current = performance.now();
      frame.current = requestAnimationFrame(step);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      isRunning.current = event.shiftKey;
      if (!KEY_DIRECTIONS[event.key] || isTyping(event.target)) return;
      event.preventDefault();
      pressed.current.add(event.key);
      if (!frame.current) {
        lastTime.current = performance.now();
        frame.current = requestAnimationFrame(step);
      }
    };
    const onKeyUp = (event: KeyboardEvent) => {
      isRunning.current = event.shiftKey;
      // With Shift held a letter arrives uppercase, released lowercase (or the reverse): drop both.
      pressed.current.delete(event.key);
      pressed.current.delete(event.key.toLowerCase());
      pressed.current.delete(event.key.toUpperCase());
    };
    const onBlur = () => pressed.current.clear();
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);
    return () => {
      cancelAnimationFrame(frame.current);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
    };
  }, []);

  const goTo = (x: number, y: number) => {
    const from = positionRef.current;
    const officeLayout = layoutRef.current;
    const isFree = (pointX: number, pointY: number) =>
      pointX >= EDGE_PX && pointY >= EDGE_PX && pointX <= officeLayout.width - EDGE_PX - AVATAR_PX && pointY <= officeLayout.height - EDGE_PX - AVATAR_PX && !hitsSolid(officeLayout, pointX, pointY, extraSolidsRef.current);
    const path = findPath(from, { x, y }, isFree, officeLayout.width, officeLayout.height);
    waypoints.current = path ?? [];
    startLoop.current();
  };

  return { ...position, goTo };
};

export const isTypingTarget = isTyping;
