import { CLOSE_X_PATHS } from "@/components/icons/close-x";
import { type RefObject, useCallback, useEffect, useRef, useState } from "react";
import { relativeTime } from "@/utils/relative-time";
import "@/styles/thread-find.css";

interface ThreadFindProps {
  containerRef: RefObject<HTMLDivElement | null>;
  renderVersion: unknown;
  olderCount: number;
  timeOfMessage: (userItemId: string) => number | null;
  onJump: () => void;
}

interface PromptEntry {
  id: string;
  text: string;
  at: number | null;
}

const SEARCH_DELAY_MS = 120;
const PROMPT_CHARS = 110;
const MATCHES_MAX = 500;
const JUMP_TOP_PX = 96;
const HIGHLIGHT = "thread-find";
const HIGHLIGHT_CURRENT = "thread-find-current";
// Chrome around the messages that isn't the conversation itself.
const SKIPPED = "button, svg, .message-meta, .thread-find, .code-head, .trace-row, script, style";

// Accents and case don't matter ("cancion" finds "Canción"), one char in for one char out so offsets stay put.
const fold = (text: string) => {
  let out = "";
  for (const char of text) out += (char.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase()[0] ?? char).padEnd(char.length, " ");
  return out;
};

const hasHighlights = () => typeof CSS !== "undefined" && "highlights" in CSS && typeof Highlight !== "undefined";

// Ctrl+F in the thread: empty, it lists your requests of this session (jump to any); with text, it finds it in the
// loaded conversation, marks every hit (CSS highlights, the DOM is never touched) and walks them with Enter.
export const ThreadFind = ({ containerRef, renderVersion, olderCount, timeOfMessage, onJump }: ThreadFindProps) => {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [matches, setMatches] = useState<Range[]>([]);
  const [current, setCurrent] = useState(0);
  const [prompts, setPrompts] = useState<PromptEntry[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);

  const close = useCallback(() => {
    setIsOpen(false);
    setQuery("");
    setMatches([]);
    if (hasHighlights()) {
      CSS.highlights.delete(HIGHLIGHT);
      CSS.highlights.delete(HIGHLIGHT_CURRENT);
    }
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== "f" || event.shiftKey || event.altKey) return;
      const container = containerRef.current;
      if (!container || !container.offsetParent) return;
      event.preventDefault();
      setIsOpen(true);
      requestAnimationFrame(() => inputRef.current?.select());
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [containerRef]);

  // The requests, read from what's on screen, in order.
  useEffect(() => {
    if (!isOpen) return;
    const container = containerRef.current;
    if (!container) return;
    const entries = [...container.querySelectorAll<HTMLElement>(".message-user[data-user-id]")].map((element) => {
      const id = element.dataset.userId ?? "";
      const text = (element.querySelector(".message-user-text")?.textContent ?? element.textContent ?? "").replace(/\s+/g, " ").trim();
      return { id, text: text.length > PROMPT_CHARS ? `${text.slice(0, PROMPT_CHARS)}…` : text || "(solo imágenes)", at: timeOfMessage(id) };
    });
    setPrompts(entries);
  }, [isOpen, renderVersion, containerRef, timeOfMessage]);

  // Every hit in the loaded messages, as Ranges over their text nodes.
  useEffect(() => {
    if (!isOpen) return;
    const needle = fold(query.trim());
    const timer = window.setTimeout(() => {
      const container = containerRef.current;
      if (!container || !needle) return setMatches([]);
      const found: Range[] = [];
      const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT, {
        acceptNode: (node) => (node.parentElement?.closest(SKIPPED) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
      });
      for (let node = walker.nextNode(); node && found.length < MATCHES_MAX; node = walker.nextNode()) {
        const haystack = fold(node.nodeValue ?? "");
        for (let at = haystack.indexOf(needle); at !== -1 && found.length < MATCHES_MAX; at = haystack.indexOf(needle, at + needle.length)) {
          const range = document.createRange();
          range.setStart(node, at);
          range.setEnd(node, at + needle.length);
          found.push(range);
        }
      }
      setMatches(found);
      setCurrent((index) => Math.min(index, Math.max(0, found.length - 1)));
    }, SEARCH_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [query, isOpen, renderVersion, containerRef]);

  const scrollToRect = useCallback(
    (rect: DOMRect) => {
      const container = containerRef.current;
      if (!container) return;
      onJump();
      const top = container.scrollTop + rect.top - container.getBoundingClientRect().top - JUMP_TOP_PX;
      container.scrollTo({ top, behavior: "smooth" });
    },
    [containerRef, onJump],
  );

  useEffect(() => {
    if (!hasHighlights()) return;
    if (!matches.length) {
      CSS.highlights.delete(HIGHLIGHT);
      CSS.highlights.delete(HIGHLIGHT_CURRENT);
      return;
    }
    CSS.highlights.set(HIGHLIGHT, new Highlight(...matches));
    const active = matches[current];
    if (active) {
      CSS.highlights.set(HIGHLIGHT_CURRENT, new Highlight(active));
      scrollToRect(active.getBoundingClientRect());
    }
  }, [matches, current, scrollToRect]);

  useEffect(() => close, [close]);

  if (!isOpen) return null;
  const step = (delta: number) => matches.length && setCurrent((index) => (index + delta + matches.length) % matches.length);
  const jumpToPrompt = (id: string) => {
    const element = containerRef.current?.querySelector<HTMLElement>(`.message-user[data-user-id="${CSS.escape(id)}"]`);
    if (element) scrollToRect(element.getBoundingClientRect());
  };
  const hasQuery = Boolean(query.trim());

  return (
    <div className="thread-find" role="search">
      <div className="thread-find-bar">
        <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true">
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.5-3.5" />
        </svg>
        <input
          ref={inputRef}
          value={query}
          placeholder="Buscar en la conversación"
          aria-label="Buscar en la conversación"
          autoFocus
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              event.preventDefault();
              close();
            } else if (event.key === "Enter") {
              event.preventDefault();
              step(event.shiftKey ? -1 : 1);
            }
          }}
        />
        {hasQuery ? <span className="thread-find-count">{matches.length ? `${current + 1} de ${matches.length}${matches.length >= MATCHES_MAX ? "+" : ""}` : "Nada"}</span> : null}
        {hasQuery ? (
          <>
            <button type="button" className="thread-find-icon" aria-label="Anterior (Shift+Enter)" disabled={!matches.length} onClick={() => step(-1)}>
              <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true">
                <path d="m6 15 6-6 6 6" />
              </svg>
            </button>
            <button type="button" className="thread-find-icon" aria-label="Siguiente (Enter)" disabled={!matches.length} onClick={() => step(1)}>
              <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true">
                <path d="m6 9 6 6 6-6" />
              </svg>
            </button>
          </>
        ) : null}
        <button type="button" className="thread-find-icon" aria-label="Cerrar (Esc)" onClick={close}>
          <svg fill="none" viewBox="0 0 14 14" width="14" height="14" aria-hidden="true">
            {CLOSE_X_PATHS}
          </svg>
        </button>
      </div>
      {!hasQuery ? (
        <div className="thread-find-prompts">
          <span className="thread-find-label">Tus pedidos en esta sesión · {prompts.length}</span>
          {prompts.length ? (
            <ol>
              {prompts.map((prompt, index) => (
                <li key={prompt.id}>
                  <button type="button" onClick={() => jumpToPrompt(prompt.id)}>
                    <b>{index + 1}</b>
                    <span>{prompt.text}</span>
                    {prompt.at ? <em>{relativeTime(prompt.at)}</em> : null}
                  </button>
                </li>
              ))}
            </ol>
          ) : (
            <p className="thread-find-note">Todavía no hay pedidos.</p>
          )}
        </div>
      ) : null}
      {olderCount ? <p className="thread-find-note">Busca en lo cargado: hay {olderCount} mensajes anteriores sin cargar.</p> : null}
    </div>
  );
};
