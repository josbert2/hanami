import { useMutation } from "@tanstack/react-query";
import { apiRequest } from "@/api/client";

interface SummaryResult {
  ok: boolean;
  reason?: string;
  tldr?: string;
  points?: string[];
  action?: string;
}

interface MessageSummaryProps {
  text: string;
  isCollapsed: boolean;
  onToggleCollapsed: () => void;
}

// A long answer, boiled down: one sentence, a few points and what it asks you to do, with a switch to fold the full
// text away. Asked on demand (Haiku, cached on the server by the text), never while the answer is still streaming.
export const MessageSummary = ({ text, isCollapsed, onToggleCollapsed }: MessageSummaryProps) => {
  const summarize = useMutation({ mutationFn: () => apiRequest<SummaryResult>("/summarize", { method: "POST", body: { text } }) });
  const result = summarize.data;

  if (!result?.ok) {
    return (
      <div className="message-summary is-idle">
        <button type="button" className="summary-trigger" disabled={summarize.isPending} onClick={() => summarize.mutate()}>
          <span aria-hidden="true">✦</span>
          {summarize.isPending ? "Resumiendo…" : "Resumir"}
        </button>
        {result && !result.ok ? <span className="summary-error">{result.reason ?? "No se pudo resumir"}</span> : null}
        {summarize.isError ? <span className="summary-error">No se pudo resumir</span> : null}
      </div>
    );
  }

  return (
    <section className="message-summary" aria-label="Resumen">
      <header className="summary-head">
        <span className="summary-badge">✦ Resumen</span>
        <button type="button" className="summary-toggle" onClick={onToggleCollapsed}>
          {isCollapsed ? "Ver respuesta completa" : "Ocultar respuesta"}
        </button>
      </header>
      <p className="summary-tldr">{result.tldr}</p>
      {result.points?.length ? (
        <ul className="summary-points">
          {result.points.map((point) => (
            <li key={point}>{point}</li>
          ))}
        </ul>
      ) : null}
      {result.action ? (
        <p className="summary-action">
          <b>Te toca:</b> {result.action}
        </p>
      ) : null}
    </section>
  );
};
