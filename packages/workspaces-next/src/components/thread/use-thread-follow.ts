import { type RefObject, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { ARRIVING_MS, FOLLOW_GLIDE_DIVISOR, JUMP_SHOW_DELAY_MS, KEY_SCROLL_LINE_PX, KEY_SCROLL_PAGE_SHARE, THREAD_END_PX } from "./thread-constants";
import { useThreadStore } from "./thread-store";

interface ThreadFollowOptions {
  containerRef: RefObject<HTMLDivElement | null>;
  viewKey: string | null;
  renderVersion: unknown;
  isEmpty: boolean;
  /** False while the thread is kept hidden in the pool: it doesn't take keys or scroll events, and keeps its place. */
  isActive?: boolean;
}

interface FollowState {
  isStuck: boolean;
  followFrame: number;
  jumpTimer: number;
  lastViewKey: string | null | undefined;
  wasEmpty: boolean;
  restoreFromBottom: number | null;
  shownTop: number;
}

const KEY_STEPS: Record<string, number> = { PageUp: -KEY_SCROLL_PAGE_SHARE, PageDown: KEY_SCROLL_PAGE_SHARE, Home: -Infinity, End: Infinity, ArrowUp: -KEY_SCROLL_LINE_PX, ArrowDown: KEY_SCROLL_LINE_PX };
const prefersReducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const isAtEnd = (container: HTMLElement) => container.scrollHeight - container.scrollTop - container.clientHeight <= THREAD_END_PX;
const canScroll = (container: HTMLElement) => container.scrollHeight > container.clientHeight + 1;

// Following the thread: it sticks to the end while you're there. Only your intent lets go (wheel up, PageUp/Home/ArrowUp,
// grabbing the scrollbar, a touch drag away from the end) and coming back within 40 px of the end picks it up again.
// Scroll events never let go, so the app's own jumps can't be mistaken for you scrolling away. Sending picks it up
// again even if you had scrolled up: your message and the answer stay in view under the rest of the conversation.
export const useThreadFollow = ({ containerRef, viewKey, renderVersion, isEmpty, isActive = true }: ThreadFollowOptions) => {
  const [isJumpVisible, setIsJumpVisible] = useState(false);
  // A hidden thread doesn't follow your send: it reads the anchor again when it's back on screen.
  const anchorRunId = useThreadStore((state) => (isActive ? state.anchorRunId : null));
  const isActiveRef = useRef(isActive);
  const anchorRunIdRef = useRef(anchorRunId);
  useLayoutEffect(() => {
    anchorRunIdRef.current = anchorRunId;
  });
  const followRef = useRef<FollowState>({ isStuck: true, followFrame: 0, jumpTimer: 0, lastViewKey: undefined, wasEmpty: false, restoreFromBottom: null, shownTop: 0 });

  const hideJumpLatest = useCallback(() => {
    window.clearTimeout(followRef.current.jumpTimer);
    followRef.current.jumpTimer = 0;
    setIsJumpVisible(false);
  }, []);
  // Shown a beat late so it doesn't flash while switching threads; a pending show isn't restarted by every frame.
  const showJumpLatest = useCallback(() => {
    const follow = followRef.current;
    if (follow.jumpTimer) return;
    follow.jumpTimer = window.setTimeout(() => {
      follow.jumpTimer = 0;
      if (!follow.isStuck && !follow.wasEmpty) setIsJumpVisible(true);
    }, JUMP_SHOW_DELAY_MS);
  }, []);
  const dropAnchor = useCallback(() => {
    anchorRunIdRef.current = null;
    if (useThreadStore.getState().anchorRunId) useThreadStore.getState().setAnchorRunId(null);
  }, []);
  const releaseFollow = useCallback(() => {
    if (anchorRunIdRef.current) dropAnchor();
    followRef.current.isStuck = false;
  }, [dropAnchor]);
  const scrollThreadToEnd = useCallback(() => {
    const container = containerRef.current;
    if (!container) return;
    container.style.scrollBehavior = "auto";
    container.scrollTop = container.scrollHeight;
    hideJumpLatest();
  }, [containerRef, hideJumpLatest]);
  // While the thread grows it glides to the end: each frame covers a third of what's left.
  const followThreadEnd = useCallback(() => {
    if (prefersReducedMotion()) return scrollThreadToEnd();
    hideJumpLatest();
    const follow = followRef.current;
    const container = containerRef.current;
    if (follow.followFrame || !container) return;
    container.style.scrollBehavior = "auto";
    const step = () => {
      const target = container.scrollHeight - container.clientHeight;
      const gap = target - container.scrollTop;
      if (!follow.isStuck || gap <= 1) {
        if (follow.isStuck) container.scrollTop = target;
        follow.followFrame = 0;
        return;
      }
      container.scrollTop += Math.max(1, gap / FOLLOW_GLIDE_DIVISOR);
      follow.followFrame = requestAnimationFrame(step);
    };
    follow.followFrame = requestAnimationFrame(step);
  }, [containerRef, hideJumpLatest, scrollThreadToEnd]);
  // Your message landed: from here the thread follows the end again.
  const takeAnchor = useCallback(() => {
    const container = containerRef.current;
    const runId = anchorRunIdRef.current;
    if (!container || !runId || !container.querySelector(`[data-user-id="${CSS.escape(`${runId}-prompt`)}"]`)) return;
    dropAnchor();
    followRef.current.isStuck = true;
  }, [containerRef, dropAnchor]);

  // Back on screen: the thread returns where you left it (at the end if it was following it), before anything else moves it.
  useLayoutEffect(() => {
    const wasActive = isActiveRef.current;
    isActiveRef.current = isActive;
    const container = containerRef.current;
    if (!isActive || wasActive || !container) return;
    container.style.scrollBehavior = "auto";
    container.scrollTop = followRef.current.isStuck ? container.scrollHeight : followRef.current.shownTop;
  }, [containerRef, isActive]);

  // Another view (Ajustes, Resumen…) hides the whole .main with display: none, and the browser drops the scroll position
  // with the box; when the thread shows again it goes back to where you were.
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    let wasHidden = container.clientHeight === 0;
    const observer = new ResizeObserver(() => {
      const isHidden = container.clientHeight === 0;
      if (wasHidden && !isHidden && isActiveRef.current) {
        container.style.scrollBehavior = "auto";
        container.scrollTop = followRef.current.isStuck ? container.scrollHeight : followRef.current.shownTop;
      }
      wasHidden = isHidden;
    });
    observer.observe(container);
    return () => observer.disconnect();
  }, [containerRef]);

  useLayoutEffect(() => {
    const container = containerRef.current;
    const follow = followRef.current;
    if (!container || !isActiveRef.current) return;
    if (isEmpty) {
      hideJumpLatest();
      follow.wasEmpty = true;
      return;
    }
    const isNewView = follow.lastViewKey !== viewKey;
    follow.lastViewKey = viewKey;
    if (isNewView) {
      follow.isStuck = true;
      dropAnchor();
    }
    const wasEmpty = follow.wasEmpty;
    follow.wasEmpty = false;
    if (wasEmpty) {
      container.classList.add("is-arriving");
      window.setTimeout(() => container.classList.remove("is-arriving"), ARRIVING_MS);
    }
    if (follow.restoreFromBottom !== null) {
      container.scrollTop = container.scrollHeight - follow.restoreFromBottom;
      follow.restoreFromBottom = null;
      return;
    }
    takeAnchor();
    if (isNewView || wasEmpty) scrollThreadToEnd();
    else if (follow.isStuck) followThreadEnd();
    else showJumpLatest();
  }, [containerRef, dropAnchor, followThreadEnd, hideJumpLatest, isEmpty, renderVersion, scrollThreadToEnd, showJumpLatest, takeAnchor, viewKey]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const follow = followRef.current;
    const onWheel = (event: WheelEvent) => {
      if (event.deltaY >= 0 || !canScroll(container)) return;
      // A code block or other inner scroller that can still go up takes the wheel itself.
      const inner = event.target instanceof Element ? event.target.closest("pre, .diff-card-body, [data-scrolls]") : null;
      if (inner && inner !== container && inner.scrollTop > 0) return;
      releaseFollow();
    };
    const onPointerDown = (event: PointerEvent) => {
      if (event.target === container && canScroll(container)) releaseFollow();
    };
    const onTouchMove = () => {
      if (!isAtEnd(container)) releaseFollow();
    };
    const onScroll = () => {
      // Hiding the thread can fire a scroll to 0: it isn't you leaving the end.
      if (!isActiveRef.current || container.clientHeight === 0) return;
      follow.shownTop = container.scrollTop;
      if (anchorRunIdRef.current) return;
      if (isAtEnd(container)) {
        follow.isStuck = true;
        hideJumpLatest();
      } else if (!follow.isStuck) showJumpLatest();
    };
    // The thread never holds keyboard focus (clicking text leaves it on the body), so its keys are handled here.
    const onKeyDown = (event: KeyboardEvent) => {
      if (!isActiveRef.current) return;
      const step = KEY_STEPS[event.key];
      if (step === undefined || event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.target instanceof Element && event.target.closest("input, textarea, select, button, [contenteditable], dialog")) return;
      if (!canScroll(container)) return;
      event.preventDefault();
      if (step < 0) releaseFollow();
      if (Math.abs(step) === Infinity) container.scrollTop = step < 0 ? 0 : container.scrollHeight;
      else container.scrollBy(0, Math.abs(step) < 1 ? step * container.clientHeight : step);
    };
    container.addEventListener("wheel", onWheel, { passive: true });
    container.addEventListener("pointerdown", onPointerDown);
    container.addEventListener("touchmove", onTouchMove, { passive: true });
    container.addEventListener("scroll", onScroll, { passive: true });
    document.addEventListener("keydown", onKeyDown);
    return () => {
      container.removeEventListener("wheel", onWheel);
      container.removeEventListener("pointerdown", onPointerDown);
      container.removeEventListener("touchmove", onTouchMove);
      container.removeEventListener("scroll", onScroll);
      document.removeEventListener("keydown", onKeyDown);
      cancelAnimationFrame(follow.followFrame);
      window.clearTimeout(follow.jumpTimer);
    };
  }, [containerRef, hideJumpLatest, releaseFollow, showJumpLatest]);

  const jumpToLatest = useCallback(() => {
    followRef.current.isStuck = true;
    scrollThreadToEnd();
  }, [scrollThreadToEnd]);
  const keepDistanceFromBottom = useCallback((fromBottom: number) => {
    followRef.current.restoreFromBottom = fromBottom;
  }, []);
  // The live answer grew without the thread re-rendering: the same step as a render of the same view.
  const isEmptyRef = useRef(isEmpty);
  isEmptyRef.current = isEmpty;
  const onContentGrow = useCallback(() => {
    const follow = followRef.current;
    if (isEmptyRef.current || !isActiveRef.current || !containerRef.current || follow.restoreFromBottom !== null) return;
    takeAnchor();
    if (follow.isStuck) followThreadEnd();
    else showJumpLatest();
  }, [containerRef, followThreadEnd, showJumpLatest, takeAnchor]);

  return { isJumpVisible, jumpToLatest, releaseFollow, keepDistanceFromBottom, onContentGrow };
};
