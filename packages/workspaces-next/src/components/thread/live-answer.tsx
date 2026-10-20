import { useEffect, useLayoutEffect, useRef } from "react";
import { isLiteMode } from "@/utils/lite-mode";
import { markdownHtml } from "./markdown/markdown-html";
import { renderMarkdown } from "./markdown/render-markdown";
import { animateStreaming, patchLiveAnswer } from "./stream/animate-streaming";
import { streamAppearance } from "./stream/stream-appearance";
import { clockFor } from "./stream/stream-registry";
import { STREAM_TAIL_CHARS } from "./thread-constants";
import { useIsPaneActive } from "./thread-pane-context";
import { useThreadStore } from "./thread-store";
import { escapeHtml } from "./utils/escape-html";

interface LiveAnswerProps {
  runId: string;
  workspaceColor: string | undefined;
  /** After each text frame lands, so the thread can follow its end and place the status line. */
  onGrow?: () => void;
}

// The answer being written. Its words are wrapped and timed imperatively (markdown output only), like the legacy:
// only this element changes per text frame, so the rest of the thread never re-renders while Claude writes. It reads
// the streamed text from the store itself for that reason.
export const LiveAnswer = ({ runId, workspaceColor, onGrow }: LiveAnswerProps) => {
  // In a thread kept hidden it stops reading the stream (null never changes) and keeps the text it showed.
  const isActive = useIsPaneActive();
  const liveText = useThreadStore((state) => (isActive ? (state.streamingByRun[runId] ?? "") : null));
  const shownTextRef = useRef("");
  const text = liveText ?? shownTextRef.current;
  shownTextRef.current = text;
  const elementRef = useRef<HTMLDivElement>(null);
  const onGrowRef = useRef(onGrow);
  useLayoutEffect(() => {
    onGrowRef.current = onGrow;
  });
  const isClassic = streamAppearance().streamMotion === "classic";
  useLayoutEffect(() => {
    const element = elementRef.current;
    if (!element) return;
    const appearance = streamAppearance();
    if (isLiteMode()) {
      // Modo lite: the text as it lands, without wrapping and timing every word.
      element.innerHTML = markdownHtml(text);
    } else if (appearance.streamMotion === "classic") {
      // Classic: the last few characters arrive blurred and fade in as more text lands.
      const cut = Math.max(0, text.length - STREAM_TAIL_CHARS);
      element.innerHTML = `${renderMarkdown(text.slice(0, cut), true)}<span class="stream-tail">${escapeHtml(text.slice(cut))}</span>`;
    } else {
      const clock = clockFor(runId);
      if (!patchLiveAnswer(element, text, runId, clock, appearance, workspaceColor)) {
        delete element.dataset.frozenLength;
        delete element.dataset.styled;
        element.innerHTML = markdownHtml(text);
        animateStreaming(element, clock, appearance, workspaceColor);
      }
    }
    onGrowRef.current?.();
  }, [text, runId, workspaceColor]);
  // Its word animations stop while it's scrolled out of view.
  useEffect(() => {
    const element = elementRef.current;
    if (!element) return;
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) entry.target.classList.toggle("is-offscreen", !entry.isIntersecting);
    }, { root: element.closest("#messages") });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return <div ref={elementRef} className={isClassic ? "message-assistant streaming" : "message-assistant streaming is-live"} />;
};
