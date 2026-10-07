import { useEffect, useLayoutEffect, useRef } from "react";
import { markdownHtml } from "./markdown/markdown-html";
import { renderMarkdown } from "./markdown/render-markdown";
import { animateStreaming, patchLiveAnswer } from "./stream/animate-streaming";
import { streamAppearance } from "./stream/stream-appearance";
import { clockFor } from "./stream/stream-registry";
import { STREAM_TAIL_CHARS } from "./thread-constants";
import { escapeHtml } from "./utils/escape-html";

interface LiveAnswerProps {
  text: string;
  runId: string | null;
  workspaceColor: string | undefined;
}

// The answer being written. Its words are wrapped and timed imperatively (markdown output only), like the legacy:
// only this element changes per text frame, so the rest of the thread never re-renders while Claude writes.
export const LiveAnswer = ({ text, runId, workspaceColor }: LiveAnswerProps) => {
  const elementRef = useRef<HTMLDivElement>(null);
  const isClassic = streamAppearance().streamMotion === "classic";
  useLayoutEffect(() => {
    const element = elementRef.current;
    if (!element) return;
    const appearance = streamAppearance();
    if (appearance.streamMotion === "classic") {
      // Classic: the last few characters arrive blurred and fade in as more text lands.
      const cut = Math.max(0, text.length - STREAM_TAIL_CHARS);
      element.innerHTML = `${renderMarkdown(text.slice(0, cut))}<span class="stream-tail">${escapeHtml(text.slice(cut))}</span>`;
      return;
    }
    if (!runId) {
      element.innerHTML = markdownHtml(text);
      return;
    }
    const clock = clockFor(runId);
    if (patchLiveAnswer(element, text, runId, clock, appearance, workspaceColor)) return;
    delete element.dataset.frozenLength;
    delete element.dataset.styled;
    element.innerHTML = markdownHtml(text);
    animateStreaming(element, clock, appearance, workspaceColor);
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
