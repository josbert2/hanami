import { forwardRef, useLayoutEffect, useRef, useState } from "react";
import type { Run } from "@/api/types";
import { LOADER_PIXELS } from "@/constants";
import { useNow } from "@/hooks/use-now";
import { LONG_THINK_MS, THINKING_FADE_MS, THINKING_TICK_MS, THINKING_TRAIL_SHOWN_CHARS } from "./thread-constants";
import { formatElapsed } from "./utils/format-elapsed";

interface ThinkingStatusProps {
  run: Run | undefined;
  streaming: string;
  thought: string;
}

const LONG_THINK_ACTIVITIES = ["Razonando", "Pensando"];

const Pixels = () => (
  <span className="pixels" aria-hidden="true">
    {Array.from({ length: LOADER_PIXELS }, (_, index) => (
      <i key={index} />
    ))}
  </span>
);

const LiveStatus = ({ run, streaming, thought }: { run: Run; streaming: string; thought: string }) => {
  const now = useNow(THINKING_TICK_MS);
  const activity = run.activity || "Pensando";
  const [activitySince, setActivitySince] = useState({ activity, at: now });
  if (activitySince.activity !== activity) setActivitySince({ activity, at: now });
  const labelRef = useRef<HTMLSpanElement>(null);
  const phaseRef = useRef("");
  const isLongThink = LONG_THINK_ACTIVITIES.includes(activity) && now - activitySince.at > LONG_THINK_MS;
  const wordCount = streaming ? streaming.trim().split(/\s+/).filter(Boolean).length : 0;
  const phase = streaming ? "Escribiendo" : isLongThink ? `${activity} a fondo` : activity;
  const trail = streaming ? "" : thought.replace(/\s+/g, " ").trim();

  // A new activity fades in instead of cutting; the word counter ticking up does not.
  useLayoutEffect(() => {
    const labelElement = labelRef.current;
    if (!labelElement || phaseRef.current === phase) return;
    if (phaseRef.current && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
      labelElement.animate([{ opacity: 0.2, transform: "translateY(3px)" }, { opacity: 1, transform: "none" }], { duration: THINKING_FADE_MS, easing: "cubic-bezier(0.23, 1, 0.32, 1)" });
    }
    phaseRef.current = phase;
  }, [phase]);

  return (
    <>
      <span className="thinking-pill">
        <Pixels />
        <span className="shimmer" id="thinking-label" data-phase={phase} ref={labelRef}>
          {streaming ? `Escribiendo · ${wordCount} ${wordCount === 1 ? "palabra" : "palabras"}` : phase}
        </span>
        <span className="thinking-timer" id="thinking-timer">
          {run.startedAt ? formatElapsed(now - run.startedAt) : ""}
        </span>
      </span>
      <span className="thinking-trail" id="thinking-trail" hidden={!trail}>
        {trail.length > THINKING_TRAIL_SHOWN_CHARS ? `…${trail.slice(-THINKING_TRAIL_SHOWN_CHARS)}` : trail}
      </span>
    </>
  );
};

// Pixel loader + shimmer label, outside #messages so its animation never restarts. It stays on the whole time Claude
// works, tools included; while the answer streams it counts the words as they land.
export const ThinkingStatus = forwardRef<HTMLDivElement, ThinkingStatusProps>(({ run, streaming, thought }, thinkingRef) => {
  const isVisible = Boolean(run) && run?.state !== "approval";
  return (
    <div className="thinking" id="thinking" hidden={!isVisible} ref={thinkingRef}>
      {run && isVisible ? (
        <LiveStatus run={run} streaming={streaming} thought={thought} />
      ) : (
        <>
          <span className="thinking-pill">
            <Pixels />
            <span className="shimmer" id="thinking-label">
              Pensando
            </span>
            <span className="thinking-timer" id="thinking-timer" />
          </span>
          <span className="thinking-trail" id="thinking-trail" hidden />
        </>
      )}
    </div>
  );
});
