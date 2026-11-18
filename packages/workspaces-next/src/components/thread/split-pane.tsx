import "@/styles/split-view.css";
import { type KeyboardEvent, type PointerEvent, useLayoutEffect, useRef } from "react";
import { PaneScopeContext } from "@/hooks/use-current-workspace";
import { SplitPaneWriteBar } from "./split-pane-header";
import { SPLIT_MAX_PERCENT, SPLIT_MIN_PERCENT, useSplitViewStore } from "./split-view-store";
import { ThreadMain } from "./thread-main";
import type { SessionTab } from "./thread-types";

const KEY_STEP_PERCENT = 2;

interface SplitPaneProps {
  tab: SessionTab;
  onOpenFile?: (path: string) => void;
  onZoomImage?: (source: string) => void;
}

// Vista dividida: the divider and the second session's thread, next to the open one inside <main>. The divider drags
// (or moves with the arrows) and both threads share the width in that ratio.
export const SplitPane = ({ tab, onOpenFile, onZoomImage }: SplitPaneProps) => {
  const percent = useSplitViewStore((state) => state.percent);
  const setPercent = useSplitViewStore((state) => state.setPercent);
  const ref = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const main = ref.current?.parentElement;
    if (!main) return;
    main.style.setProperty("--split-a", String(percent));
    main.style.setProperty("--split-b", String(100 - percent));
    return () => {
      main.style.removeProperty("--split-a");
      main.style.removeProperty("--split-b");
    };
  }, [percent]);

  const percentAt = (clientX: number) => {
    const main = ref.current?.parentElement;
    const left = main?.querySelector("#thread")?.getBoundingClientRect();
    const right = main?.querySelector(".thread.is-split-pane")?.getBoundingClientRect();
    if (!left || !right) return percent;
    return ((clientX - left.left) / (right.right - left.left)) * 100;
  };

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    document.documentElement.classList.add("is-split-dragging");
  };
  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (event.currentTarget.hasPointerCapture(event.pointerId)) setPercent(percentAt(event.clientX));
  };
  const onPointerUp = (event: PointerEvent<HTMLDivElement>) => {
    event.currentTarget.releasePointerCapture(event.pointerId);
    document.documentElement.classList.remove("is-split-dragging");
  };
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      setPercent(percent + (event.key === "ArrowLeft" ? -KEY_STEP_PERCENT : KEY_STEP_PERCENT));
    }
  };

  return (
    <>
      <div
        ref={ref}
        className="split-resizer"
        role="separator"
        aria-orientation="vertical"
        aria-label="Divisor de la vista dividida"
        aria-valuemin={SPLIT_MIN_PERCENT}
        aria-valuemax={SPLIT_MAX_PERCENT}
        aria-valuenow={Math.round(percent)}
        tabIndex={0}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onDoubleClick={() => setPercent(50)}
        onKeyDown={onKeyDown}
      />
      <PaneScopeContext.Provider value={{ workspaceId: tab.workspaceId, sessionId: tab.sessionId }}>
        <ThreadMain composer={<SplitPaneWriteBar />} onOpenFile={onOpenFile} onZoomImage={onZoomImage} />
      </PaneScopeContext.Provider>
    </>
  );
};
