import { useLayoutEffect, useRef, useState } from "react";
import { QUESTION_ROLL_MS, QUESTION_ROLL_SETTLE_MS } from "./thread-constants";

interface Roll {
  previous: string;
  direction: "up" | "down";
  isRolled: boolean;
}

const prefersReducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// Every character that changes rolls up (forward) or down (back), then the counter settles back to plain text.
export const Odometer = ({ value, direction }: { value: string; direction: "up" | "down" }) => {
  const [roll, setRoll] = useState<Roll | null>(null);
  const shownRef = useRef(value);
  useLayoutEffect(() => {
    const previous = shownRef.current;
    shownRef.current = value;
    if (!previous || previous === value || prefersReducedMotion()) return setRoll(null);
    setRoll({ previous, direction, isRolled: false });
    let innerFrame = 0;
    const outerFrame = requestAnimationFrame(() => {
      innerFrame = requestAnimationFrame(() => setRoll((current) => (current ? { ...current, isRolled: true } : current)));
    });
    const settle = window.setTimeout(() => setRoll(null), QUESTION_ROLL_MS + QUESTION_ROLL_SETTLE_MS);
    return () => {
      cancelAnimationFrame(outerFrame);
      cancelAnimationFrame(innerFrame);
      window.clearTimeout(settle);
    };
  }, [value, direction]);
  if (!roll) return <span className="qcard-count-value">{value}</span>;
  return (
    <span className="qcard-count-value">
      {[...value].map((character, index) => {
        const old = roll.previous[index] ?? "";
        if (old === character) return <span key={index}>{character}</span>;
        const [top, bottom] = roll.direction === "down" ? [character, old] : [old, character];
        return (
          <span key={index} className="roll">
            <span className={`roll-track${roll.isRolled ? " rolled" : ""}`} data-direction={roll.direction}>
              <span>{top}</span>
              <span>{bottom}</span>
            </span>
          </span>
        );
      })}
    </span>
  );
};
