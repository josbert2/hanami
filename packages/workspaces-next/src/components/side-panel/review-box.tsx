import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { apiRequest } from "@/api/client";
import { composerActions } from "@/components/composer/composer-store";
import { notify } from "@/components/notify/notify";
import "@/styles/review-box.css";

interface ReviewFinding {
  title: string;
  body: string;
  priority: number;
  confidence: number;
  file: string;
  line?: number;
}

interface Review {
  id: string;
  state: "working" | "done" | "error";
  findings: ReviewFinding[];
  verdict: "correcto" | "con problemas" | null;
  summary: string;
  error: string | null;
  costUsd?: number;
}

const REVIEW_POLL_MS = 3000;

const fixPrompt = (finding: ReviewFinding) =>
  `Arregla esto que encontró la revisión (P${finding.priority}): ${finding.title}\n${finding.file}${finding.line ? `:${finding.line}` : ""}\n\n${finding.body}`;

// "Revisar" (Codex's /review): a read-only reviewer over the uncommitted changes, findings by priority. "Arreglar"
// leaves the finding in the composer so you decide where and when it goes.
export const ReviewBox = ({ workspaceId, isHidden }: { workspaceId: string; isHidden: boolean }) => {
  const [reviewId, setReviewId] = useState<string | null>(null);
  const review = useQuery({
    queryKey: ["workspaces", workspaceId, "review", reviewId],
    queryFn: () => apiRequest<Review>(`/workspaces/${workspaceId}/review/${reviewId}`),
    enabled: Boolean(reviewId),
    refetchInterval: (current) => (current.state.data?.state === "working" || !current.state.data ? REVIEW_POLL_MS : false),
  });
  const data = review.data;
  const isWorking = Boolean(reviewId) && (!data || data.state === "working");

  const start = async () => {
    const started = await apiRequest<Review>(`/workspaces/${workspaceId}/review`, { method: "POST", body: {} }).catch((error: unknown) => {
      notify({ kind: "error", title: "No pude empezar la revisión", body: error instanceof Error ? error.message : String(error) });
      return null;
    });
    if (started) setReviewId(started.id);
  };

  if (isHidden && !reviewId) return null;
  return (
    <div className="review-box">
      <div className="review-head">
        <button type="button" className="review-start" disabled={isWorking} onClick={() => void start()}>
          {isWorking ? "Revisando…" : data ? "Revisar de nuevo" : "Revisar cambios"}
        </button>
        <span className="review-hint">
          {isWorking ? "Lee el diff sin tocar nada; tarda menos de un minuto." : data?.state === "done" ? `${data.findings.length ? `${data.findings.length} hallazgo${data.findings.length === 1 ? "" : "s"}` : "Sin hallazgos"}${data.costUsd ? ` · US$${data.costUsd.toFixed(2)}` : ""}` : "Un revisor de solo lectura busca bugs que introducen estos cambios."}
        </span>
      </div>
      {data?.state === "error" ? <p className="review-error">{data.error}</p> : null}
      {data?.state === "done" ? (
        <>
          {data.summary ? <p className="review-summary">{data.summary}</p> : null}
          {data.findings.map((finding) => (
            <article className="review-finding" key={`${finding.file}:${finding.line ?? 0}:${finding.title}`} data-priority={finding.priority}>
              <div className="review-finding-head">
                <span className="review-pill">P{finding.priority}</span>
                <strong>{finding.title}</strong>
              </div>
              <code className="review-where">
                {finding.file}
                {finding.line ? `:${finding.line}` : ""} · {Math.round(finding.confidence * 100)}% seguro
              </code>
              <p>{finding.body}</p>
              <button type="button" className="review-fix" onClick={() => composerActions().setText(fixPrompt(finding))}>
                Arreglar
              </button>
            </article>
          ))}
        </>
      ) : null}
    </div>
  );
};
