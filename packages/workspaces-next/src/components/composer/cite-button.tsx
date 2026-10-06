import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { addQuote } from "./add-files";
import { CITE_BUTTON_ABOVE_PX, CITE_BUTTON_EDGE_PX, CITE_BUTTON_RIGHT_OFFSET_PX, CITE_BUTTON_WIDTH_PX } from "./composer-constants";
import { QuoteIcon } from "./composer-icons";
import type { QuoteSource } from "./composer-types";
import { focusPrompt } from "./utils/prompt-element";

const QUOTABLE = "#messages .message-assistant, #messages .message-user, #terminal-output, .diff-card, .diff-dialog-body";

interface CiteState {
  text: string;
  source: QuoteSource | null;
  left: number;
  top: number;
}

// From the terminal or a diff the chip says where it came from, and goes to Claude as a code block.
const quoteSourceOf = (element: Element): QuoteSource | null => {
  if (element.matches("#terminal-output")) return { label: "Terminal", fence: "" };
  const diff = element.closest(".diff-card, .diff-dialog-body");
  if (!diff) return null;
  const file = element.closest(".diff-card")?.querySelector(".diff-card-file")?.textContent?.trim();
  return { label: `Diff${file ? ` · ${file}` : ""}`, fence: "diff" };
};

// Select part of an answer and "Citar" drops it into the composer as a quote.
export const CiteButton = () => {
  const [cite, setCite] = useState<CiteState | null>(null);

  useEffect(() => {
    const onSelectionChange = () => {
      const selection = document.getSelection();
      const text = selection?.toString().trim() ?? "";
      const source = selection?.anchorNode?.parentElement?.closest(QUOTABLE);
      if (!selection || !text || !source || !selection.rangeCount) return setCite(null);
      const rect = selection.getRangeAt(0).getBoundingClientRect();
      setCite({
        text,
        source: quoteSourceOf(source),
        left: Math.min(window.innerWidth - CITE_BUTTON_WIDTH_PX, Math.max(CITE_BUTTON_EDGE_PX, rect.right - CITE_BUTTON_RIGHT_OFFSET_PX)),
        top: Math.max(CITE_BUTTON_EDGE_PX, rect.top - CITE_BUTTON_ABOVE_PX),
      });
    };
    const hide = (event: Event) => {
      if (event.target instanceof Element && event.target.matches("#messages, #terminal-output")) setCite(null);
    };
    document.addEventListener("selectionchange", onSelectionChange);
    document.addEventListener("scroll", hide, { capture: true, passive: true });
    return () => {
      document.removeEventListener("selectionchange", onSelectionChange);
      document.removeEventListener("scroll", hide, { capture: true });
    };
  }, []);

  return createPortal(
    <button
      type="button"
      className="cite-button"
      hidden={!cite}
      style={cite ? { left: `${cite.left}px`, top: `${cite.top}px` } : undefined}
      onMouseDown={(event) => event.preventDefault()}
      onClick={() => {
        if (!cite) return;
        addQuote(cite.text, cite.source);
        focusPrompt();
        document.getSelection()?.removeAllRanges();
        setCite(null);
      }}
    >
      <QuoteIcon sizePx={13} />
      {cite?.source ? "Mandar a Claude" : "Citar"}
    </button>,
    document.body,
  );
};
