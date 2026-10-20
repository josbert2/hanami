import { type RefObject, useEffect, useRef } from "react";
import { notify } from "@/components/notify/notify";
import { useRevealStore } from "./reveal-store";
import { REVEAL_MAX_OLDER_LOADS, REVEAL_SETTLE_MS, REVEAL_SMOOTH_GRACE_MS } from "./thread-constants";

interface RevealOptions {
  containerRef: RefObject<HTMLDivElement | null>;
  sessionId: string | null;
  hasItems: boolean;
  olderCount: number;
  renderVersion: unknown;
  loadOlderTurns: () => Promise<void>;
  releaseFollow: () => void;
  /** A thread kept hidden in the pool doesn't look for the target: the one on screen does. */
  isActive?: boolean;
}

const isOutOfView = (container: HTMLElement, element: HTMLElement) => {
  const box = element.getBoundingClientRect();
  const frame = container.getBoundingClientRect();
  return box.bottom < frame.top || box.top > frame.bottom;
};

// Older turns arriving (or the thread restoring its place) can move the message away right after the jump: for a
// moment it's brought back whenever it leaves the view, until you scroll yourself.
const keepInView = (container: HTMLElement, element: HTMLElement, releaseFollow: () => void) => {
  const startsAt = Date.now() + REVEAL_SMOOTH_GRACE_MS;
  const until = startsAt + REVEAL_SETTLE_MS;
  let frame = 0;
  const stop = () => {
    cancelAnimationFrame(frame);
    container.removeEventListener("wheel", stop);
    container.removeEventListener("touchstart", stop);
  };
  const check = () => {
    if (Date.now() > until || !element.isConnected) return stop();
    releaseFollow();
    if (Date.now() > startsAt && isOutOfView(container, element)) element.scrollIntoView({ block: "center" });
    frame = requestAnimationFrame(check);
  };
  container.addEventListener("wheel", stop, { passive: true });
  container.addEventListener("touchstart", stop, { passive: true });
  frame = requestAnimationFrame(check);
};

const flashFound = (target: HTMLElement) => {
  target.scrollIntoView({ block: "center", behavior: "smooth" });
  target.classList.remove("is-found");
  void target.offsetWidth;
  target.classList.add("is-found");
};

// Jumps to one message of the open thread (a search hit): loads older turns until it's there, centres it, flashes it.
export const useRevealMessage = ({ containerRef, sessionId, hasItems, olderCount, renderVersion, loadOlderTurns, releaseFollow, isActive = true }: RevealOptions) => {
  const target = useRevealStore((state) => (isActive ? state.target : null));
  const olderLoads = useRef(0);
  useEffect(() => {
    const container = containerRef.current;
    if (!target || !container || target.sessionId !== sessionId || !hasItems) return;
    const messageId = CSS.escape(target.messageId);
    const found = container.querySelector<HTMLElement>(`[data-user-id^="${messageId}"], [data-text-id^="${messageId}"]`);
    if (!found && olderCount && olderLoads.current < REVEAL_MAX_OLDER_LOADS) {
      olderLoads.current += 1;
      void loadOlderTurns();
      return;
    }
    olderLoads.current = 0;
    useRevealStore.getState().clear();
    if (!found) return notify({ kind: "info", title: "No encontré ese mensaje", body: "Puede haber cambiado; te dejé en la sesión." });
    // Let go of the thread's end inside the frame: a scroll event still queued from opening the session (at the end)
    // would otherwise stick it there again.
    requestAnimationFrame(() => {
      releaseFollow();
      flashFound(found);
      keepInView(container, found, releaseFollow);
    });
  }, [containerRef, hasItems, loadOlderTurns, olderCount, releaseFollow, renderVersion, sessionId, target]);
};
