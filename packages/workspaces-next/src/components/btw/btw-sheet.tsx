import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useShallow } from "zustand/react/shallow";
import { markdownHtml } from "@/components/thread/markdown/markdown-html";
import { CloseIcon } from "@/components/thread/thread-icons";
import { type BtwMessage, useBtwStore } from "./btw-store";

// The "Al margen" sheet: a floating panel over the thread with the side conversation from "/btw". Closing it (button,
// Esc or switching sessions) throws the conversation away. Layout idea from MonoCode's BtwSheet (MIT, (c) 2026 Nick).

const BtwAnswer = ({ message }: { message: BtwMessage }) => {
  const html = useMemo(() => (message.text ? markdownHtml(message.text) : ""), [message.text]);
  return (
    <div className={`btw-answer${message.isError ? " is-error" : ""}`}>
      {html ? <div className="message-assistant btw-markdown" dangerouslySetInnerHTML={{ __html: html }} /> : null}
      {message.isStreaming ? <div className="btw-activity">{message.activity ?? "Escribiendo"}…</div> : null}
    </div>
  );
};

export const BtwSheet = ({ workspaceId, sessionId }: { workspaceId: string | null; sessionId: string | null }) => {
  const { isOpen, messages, isBusy, ownerSessionId, ask, close } = useBtwStore(
    useShallow((state) => ({
    isOpen: state.isOpen,
    messages: state.messages,
    isBusy: state.isBusy,
    ownerSessionId: state.sessionId,
    ask: state.ask,
    close: state.close,
    })),
  );
  const [draft, setDraft] = useState("");
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  // Another session (or none) on screen: the side conversation belonged to the one before.
  useEffect(() => {
    if (isOpen && (sessionId !== ownerSessionId || !workspaceId)) close();
  }, [isOpen, sessionId, ownerSessionId, workspaceId, close]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      event.preventDefault();
      close();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, close]);

  useEffect(() => {
    if (isOpen) requestAnimationFrame(() => inputRef.current?.focus());
    else setDraft("");
  }, [isOpen]);

  useLayoutEffect(() => {
    const element = scrollRef.current;
    if (element) element.scrollTop = element.scrollHeight;
  }, [messages]);

  if (!isOpen) return null;

  const submit = () => {
    if (!draft.trim() || isBusy) return;
    void ask(draft);
    setDraft("");
  };

  return createPortal(
    <aside className="btw-sheet" role="dialog" aria-label="Al margen">
      <header className="btw-header">
        <div className="btw-title">
          <strong>Al margen</strong>
          <span>No se guarda en la sesión</span>
        </div>
        <button type="button" className="btw-close" aria-label="Cerrar" title="Cerrar (Esc)" onClick={close}>
          <CloseIcon size={14} />
        </button>
      </header>
      <div className="btw-body" ref={scrollRef}>
        {messages.length ? (
          messages.map((message) => (message.role === "user" ? <div key={message.id} className="btw-question">{message.text}</div> : <BtwAnswer key={message.id} message={message} />))
        ) : (
          <p className="btw-empty">Pregunta algo sobre esta sesión sin interrumpirla. La respuesta no queda en el hilo.</p>
        )}
      </div>
      <form
        className="btw-form"
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        <textarea
          ref={inputRef}
          className="btw-input"
          rows={2}
          value={draft}
          placeholder={isBusy ? "Respondiendo…" : messages.length ? "Sigue preguntando…" : "¿Qué quieres saber?"}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
              event.preventDefault();
              submit();
            }
          }}
        />
        <button type="submit" className="btw-send" disabled={!draft.trim() || isBusy}>
          Preguntar
        </button>
      </form>
    </aside>,
    document.body,
  );
};
