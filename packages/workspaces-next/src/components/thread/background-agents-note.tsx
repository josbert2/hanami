import { MathCurveLoader } from "@/components/loaders/math-curve-loader";
import { useNow } from "@/hooks/use-now";
import { useBackgroundStore } from "@/live/background-store";
import { THINKING_TICK_MS } from "./thread-constants";
import { formatElapsed } from "./utils/format-elapsed";

// Under the last answer while agents launched by an ended run keep working: what they are on and for how long. When
// they finish, Claude picks up their results in a run of its own, which streams and notifies as usual.
export const BackgroundAgentsNote = ({ sessionId }: { sessionId: string | null }) => {
  const entry = useBackgroundStore((state) => (sessionId ? state.bySession[sessionId] : undefined));
  const now = useNow(THINKING_TICK_MS);
  if (!entry?.tasks.length) return null;
  const count = entry.tasks.length;
  // One pill (mockup manual-20261115-1800-agentes-fondo-heart C): the heart loader, how many, what they're on, the time;
  // the promise to report back underneath.
  return (
    <div className="background-agents" role="status">
      <span className="background-agents-pill">
        <MathCurveLoader variant="heart" size={16} className="thinking-curve" />
        <b>{count === 1 ? "1 agente" : `${count} agentes`}</b>
        <span className="background-agents-list">{entry.tasks.map((task) => task.description).join(" · ")}</span>
        <span className="thinking-timer">{formatElapsed(now - entry.since)}</span>
      </span>
      <small className="background-agents-hint">Te aviso cuando Claude retome con lo que traigan.</small>
    </div>
  );
};
