import { useQuery } from "@tanstack/react-query";
import { githubQuery } from "./thread-queries";
import type { GithubRun, GithubSummary } from "./thread-types";

const GH_STATE_LABELS: Record<string, string> = { OPEN: "Abierto", DRAFT: "Borrador", MERGED: "Mergeado", CLOSED: "Cerrado" };
const GH_CHECK_LABELS: Record<string, string> = { success: "checks ✓", failure: "checks ✗", pending: "checks en curso" };

const runLook = (run: GithubRun) => {
  if (run.status !== "completed") return { tone: "pending", label: "En curso" };
  if (run.conclusion === "success") return { tone: "success", label: "OK" };
  if (run.conclusion === "failure" || run.conclusion === "timed_out") return { tone: "failure", label: "Falló" };
  return { tone: "neutral", label: run.conclusion ?? "—" };
};

const pillLook = (data: GithubSummary) => {
  if (data.pr) {
    const comments = data.pr.reviewComments ? ` · ${data.pr.reviewComments} ${data.pr.reviewComments === 1 ? "comentario" : "comentarios"}` : "";
    const checks = data.pr.checks ? ` · ${GH_CHECK_LABELS[data.pr.checks] ?? data.pr.checks}` : "";
    return { href: data.pr.url, tone: data.pr.checks ?? "neutral", label: `#${data.pr.number}`, tip: `${data.pr.title} · ${GH_STATE_LABELS[data.pr.state] ?? data.pr.state}${checks}${comments}` };
  }
  const lastRun = data.runs?.[0];
  const repo = data.repo ?? { name: "", url: "" };
  if (!lastRun) return { href: repo.url, tone: "neutral", label: repo.name, tip: repo.url };
  const look = runLook(lastRun);
  return { href: lastRun.url ?? repo.url, tone: look.tone, label: "CI", tip: `${repo.name} · CI ${look.label.toLowerCase()} · ${lastRun.name}: ${lastRun.title}` };
};

// An icon chip (GitHub mark + "#123" or "CI") with a status dot; the detail is the tooltip.
export const GithubPill = ({ workspaceId }: { workspaceId: string }) => {
  const github = useQuery(githubQuery(workspaceId));
  if (!github.data?.available) return <a className="pill gh-pill" id="thread-github" target="_blank" rel="noopener" hidden />;
  const look = pillLook(github.data);
  return (
    <a className="pill gh-pill" id="thread-github" target="_blank" rel="noopener" href={look.href} data-tone={look.tone} data-tip={look.tip} aria-label={look.tip}>
      <svg viewBox="0 0 24 24" className="ichip-icon" aria-hidden="true">
        <circle cx="6" cy="5" r="2.5" />
        <circle cx="6" cy="19" r="2.5" />
        <circle cx="18" cy="12" r="2.5" />
        <path d="M6 7.5v9M15.5 12H11a5 5 0 0 1-5-5" />
      </svg>
      <span>{look.label}</span>
      <span className="ichip-badge" />
    </a>
  );
};
