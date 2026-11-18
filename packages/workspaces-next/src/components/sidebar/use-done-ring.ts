import { useEffect, useRef, useState } from "react";
import type { WorkspaceRunState } from "./workspace-status";

/** How long the green border stays around a workspace that just finished, closing as it goes. */
export const DONE_RING_MS = 180_000;

// When each workspace finished, outside the row: the list moving a row to another group remounts it, and the border
// has to pick up where it was instead of starting over.
const finishedAt = new Map<string, number>();

const pending = (workspaceId: string) => {
  const at = finishedAt.get(workspaceId);
  return at !== undefined && Date.now() - at < DONE_RING_MS ? { at, delayMs: at - Date.now() } : null;
};

// A workspace that finished gets a green border that closes over three minutes (a timer, like the tab's check). A new
// run, a question or an error takes it away.
export const useDoneRing = (workspaceId: string, runState: WorkspaceRunState) => {
  const [ring, setRing] = useState(() => pending(workspaceId));
  const previous = useRef(runState);

  useEffect(() => {
    const was = previous.current;
    previous.current = runState;
    if (runState === "finished" && was !== "finished") {
      const at = Date.now();
      finishedAt.set(workspaceId, at);
      setRing({ at, delayMs: 0 });
    } else if (runState === "working" || runState === "approval" || runState === "error") {
      finishedAt.delete(workspaceId);
      setRing(null);
    }
  }, [workspaceId, runState]);

  useEffect(() => {
    if (!ring) return;
    const timer = window.setTimeout(() => setRing(null), Math.max(0, ring.at + DONE_RING_MS - Date.now()));
    return () => window.clearTimeout(timer);
  }, [ring]);

  return ring;
};
