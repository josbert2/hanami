import { useEffect, useRef, useState } from "react";

// Same as .tof .sp.is-agent's transition in team-office.css: how long an agent takes to cross to its new spot.
export const AGENT_WALK_MS = 1600;

// The agents whose spot just changed (couch → desk when they start, desk → couch when they finish): they walk there,
// facing you, for the length of the move.
export const useWalkingAgents = (spots: string[]) => {
  const previous = useRef(new Map<number, string>());
  const [walking, setWalking] = useState(() => new Set<number>());
  const key = spots.join("|");
  useEffect(() => {
    const moved: number[] = [];
    for (const spot of spots) {
      const number = Number(spot.split(":")[0]);
      const before = previous.current.get(number);
      if (before !== undefined && before !== spot) moved.push(number);
      previous.current.set(number, spot);
    }
    if (!moved.length) return;
    setWalking((current) => new Set([...current, ...moved]));
    const timer = window.setTimeout(() => setWalking((current) => new Set([...current].filter((number) => !moved.includes(number)))), AGENT_WALK_MS);
    return () => window.clearTimeout(timer);
  }, [key]);
  return walking;
};
