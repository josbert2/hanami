import { PixelLoader } from "@/components/loaders";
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
  return (
    <div className="background-agents" role="status">
      <span className="thinking-pill">
        <PixelLoader />
        <span className="shimmer">{count === 1 ? "1 agente trabajando en segundo plano" : `${count} agentes trabajando en segundo plano`}</span>
        <span className="thinking-timer">{formatElapsed(now - entry.since)}</span>
      </span>
      <span className="background-agents-list">
        {entry.tasks.map((task) => task.description).join(" · ")}
        <small>Te aviso cuando Claude retome con lo que traigan.</small>
      </span>
    </div>
  );
};
