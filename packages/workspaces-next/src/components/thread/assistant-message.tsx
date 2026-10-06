import { memo, useMemo, useRef, useState } from "react";
import { formatWhen } from "@/utils/format-when";
import { markdownHtml } from "./markdown/markdown-html";
import { animateStreaming, isClockDone } from "./stream/animate-streaming";
import { streamAppearance } from "./stream/stream-appearance";
import { finishingClocks } from "./stream/stream-registry";
import { MESSAGE_COPIED_MS } from "./thread-constants";
import { MessageCopyIcon } from "./thread-icons";
import type { TextItem } from "./thread-types";
import { useEnterClass } from "./use-enter-class";
import { useMarkdownPrefix } from "./use-markdown-prefix";

interface AssistantMessageProps {
  item: TextItem;
  workspaceColor: string | undefined;
}

export const AssistantMessage = memo(({ item, workspaceColor }: AssistantMessageProps) => {
  const { enterClass, onAnimationEnd } = useEnterClass(item.id);
  const elementRef = useRef<HTMLDivElement>(null);
  const [isCopied, setIsCopied] = useState(false);
  const html = useMemo(() => markdownHtml(item.text), [item.text]);
  useMarkdownPrefix(elementRef, html, (element) => {
    // The words still queued from the live answer keep their turn instead of all appearing at once.
    const clock = finishingClocks.get(item.id);
    if (!clock) return;
    const appearance = streamAppearance();
    if (isClockDone(clock, appearance)) finishingClocks.delete(item.id);
    else animateStreaming(element, clock, appearance, workspaceColor);
  });
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(item.text);
      setIsCopied(true);
      window.setTimeout(() => setIsCopied(false), MESSAGE_COPIED_MS);
    } catch {}
  };
  return (
    <div ref={elementRef} className={`message-assistant${enterClass}`} onAnimationEnd={onAnimationEnd} data-text-id={item.id}>
      <div className="message-meta">
        {item.at ? <time title={new Date(item.at).toLocaleString("es")}>{formatWhen(item.at)}</time> : null}
        <button type="button" className={`message-copy${isCopied ? " is-copied" : ""}`} data-copy-message={item.id} aria-label="Copiar respuesta" title="Copiar" onClick={copy}>
          <MessageCopyIcon />
        </button>
      </div>
    </div>
  );
});
