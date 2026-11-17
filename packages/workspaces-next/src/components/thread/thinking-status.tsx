import { MathCurveLoader } from "@/components/loaders/math-curve-loader";
import { forwardRef, useLayoutEffect, useRef, useState } from "react";
import type { Run } from "@/api/types";
import { useNow } from "@/hooks/use-now";
import { LONG_THINK_MS, THINKING_FADE_MS, THINKING_TICK_MS, THINKING_TRAIL_SHOWN_CHARS } from "./thread-constants";
import { useThreadStore } from "./thread-store";
import { autoChoiceLabel } from "./utils/auto-choice-label";
import { formatElapsed } from "./utils/format-elapsed";

interface ThinkingStatusProps {
  run: Run | undefined;
}

const LONG_THINK_ACTIVITIES = ["Razonando", "Pensando"];

// Como los verbos de Claude Code: mientras el estado es genérico, va rotando uno distinto (fijo por corrida, así no
// salta al azar en cada render). Las actividades concretas (Escribiendo, una herramienta) se muestran tal cual.
const WHIMSICAL_VERBS = [
  "Cavilando", "Maquinando", "Rumiando", "Tramando", "Hilando", "Cocinando", "Destilando", "Barajando",
  "Desenredando", "Garabateando", "Afinando", "Tejiendo", "Husmeando", "Rebuscando", "Ensamblando", "Puliendo",
];
const VERB_EVERY_MS = 6000;
const whimsicalVerb = (runId: string, elapsedMs: number) => {
  const seed = [...runId].reduce((total, char) => (total * 31 + char.charCodeAt(0)) >>> 0, 7);
  return WHIMSICAL_VERBS[(seed + Math.floor(elapsedMs / VERB_EVERY_MS)) % WHIMSICAL_VERBS.length];
};

const formatTokens = (tokens: number) => (tokens >= 1000 ? `${(tokens / 1000).toFixed(tokens >= 10_000 ? 0 : 1)}k` : String(tokens));

// The status line runs the ERP's MathCurveLoader (rose trail) instead of the pixel grid.
const Pixels = () => <MathCurveLoader size={15} className="thinking-curve" />;

const LiveStatus = ({ run }: { run: Run }) => {
  const streaming = useThreadStore((state) => state.streamingByRun[run.runId] ?? "");
  const thought = useThreadStore((state) => state.thinkingByRun[run.runId] ?? "");
  const progress = useThreadStore((state) => state.progressByRun[run.runId]);
  const now = useNow(THINKING_TICK_MS);
  // "/home/jos/.npm/_npx/…/.bin/agent-browser" reads as "agent-browser": the full command stays in the tooltip.
  const activity = (run.activity || "Pensando").replace(/(?:\/[\w.@-]+){2,}\/([\w.@-]+)/g, "$1");
  const [activitySince, setActivitySince] = useState({ activity, at: now });
  if (activitySince.activity !== activity) setActivitySince({ activity, at: now });
  const labelRef = useRef<HTMLSpanElement>(null);
  const phaseRef = useRef("");
  const isLongThink = LONG_THINK_ACTIVITIES.includes(activity) && now - activitySince.at > LONG_THINK_MS;
  const wordCount = streaming ? streaming.trim().split(/\s+/).filter(Boolean).length : 0;
  const isGeneric = activity === "Pensando";
  const phase = streaming ? "Escribiendo" : isLongThink ? `${activity} a fondo` : isGeneric && run.startedAt ? `${whimsicalVerb(run.runId, now - run.startedAt)}…` : activity;
  const tokens = progress?.tokens ?? run.tokens ?? 0;
  const thoughtMs = progress ? progress.thoughtMs + (progress.thinking ? now - progress.at : 0) : (run.thoughtMs ?? 0);
  const stats = [
    autoChoiceLabel(run),
    tokens > 0 ? `↓ ${formatTokens(tokens)} tokens` : "",
    thoughtMs >= 1000 ? `pensó ${Math.round(thoughtMs / 1000)}s` : "",
  ].filter(Boolean);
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
        <span className="shimmer" id="thinking-label" data-phase={phase} title={streaming ? undefined : run.activity || undefined} ref={labelRef}>
          {streaming ? `Escribiendo · ${wordCount} ${wordCount === 1 ? "palabra" : "palabras"}` : phase}
        </span>
        <span className="thinking-timer" id="thinking-timer">
          {run.startedAt ? formatElapsed(now - run.startedAt) : ""}
          {stats.length ? <span className="thinking-stats"> · {stats.join(" · ")}</span> : null}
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
export const ThinkingStatus = forwardRef<HTMLDivElement, ThinkingStatusProps>(({ run }, thinkingRef) => {
  const isVisible = Boolean(run) && run?.state !== "approval";
  return (
    <div className="thinking" id="thinking" hidden={!isVisible} ref={thinkingRef}>
      {run && isVisible ? (
        <LiveStatus run={run} />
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
