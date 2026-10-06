import { useQuery, useQueryClient } from "@tanstack/react-query";
import { type ReactNode, useEffect, useState } from "react";
import type { Run } from "@/api/types";
import { relativeTime } from "@/utils/relative-time";
import { PublishSection } from "./publish-section";
import { GH_CHECK_LABELS, GH_STATE_LABELS } from "./side-panel-constants";
import { githubSurfaceQuery } from "./side-panel-queries";
import type { GithubData, ReviewComment } from "./side-panel-types";
import { type PublishState, usePublish } from "./use-publish";
import { useShowRun } from "./use-show-run";
import { composerSetting } from "./utils/composer-setting";
import { errorMessage } from "./utils/error-message";
import { isGithubData } from "./utils/is-github-data";
import { runLook } from "./utils/run-look";
import { sendJson } from "./utils/send-json";

interface FixState {
  isBusy: boolean;
  error: string;
}

const THREAD_GITHUB_KEY = (workspaceId: string) => ["workspaces", workspaceId, "github"];
const timeOf = (iso: string) => relativeTime(Date.parse(iso));
const pluralComments = (count: number) => `${count} ${count === 1 ? "comentario" : "comentarios"}`;

const Section = ({ title, rows, empty }: { title: string; rows: ReactNode[]; empty: string }) => (
  <section className="gh-section">
    <h3>{title}</h3>
    {rows.length ? rows : <p className="gh-none">{empty}</p>}
  </section>
);

const ReviewComments = ({
  prNumber,
  comments,
  publish,
}: {
  prNumber: number;
  comments: ReviewComment[] | null;
  publish: PublishState;
}) => {
  const [replies, setReplies] = useState<Record<string, string>>({});
  return (
    <div className="pub-comments">
      {comments?.length ? (
        comments.map((comment) => (
          <div className="pub-comment" key={comment.id}>
            <span className="gh-meta">
              {comment.path}
              {comment.line ? `:${comment.line}` : ""} · {comment.author}
            </span>
            <p>{comment.body}</p>
            <div className="pub-reply">
              <input
                type="text"
                placeholder="Responder…"
                data-reply-input={comment.id}
                value={replies[comment.id] ?? ""}
                onChange={(event) =>
                  setReplies((current) => ({ ...current, [comment.id]: event.target.value }))
                }
              />
              <button
                type="button"
                className="gh-fix is-quiet"
                data-pub-reply={comment.id}
                data-pr={prNumber}
                onClick={async () => {
                  const isSent = await publish.reply(
                    prNumber,
                    comment,
                    (replies[comment.id] ?? "").trim(),
                  );
                  if (isSent) setReplies((current) => ({ ...current, [comment.id]: "" }));
                }}
              >
                Responder
              </button>
            </div>
          </div>
        ))
      ) : (
        <p className="gh-none">Cargando comentarios…</p>
      )}
    </div>
  );
};

// GitHub (through the user's gh): Publicar, the branch's PR with its review comments, and the repo's runs, issues and
// PRs; a failed run, an issue or a PR opens a new session already loaded with it ("Arreglar con Claude").
export const GithubSurface = ({
  workspaceId,
  isActive,
}: {
  workspaceId: string | null;
  isActive: boolean;
}) => {
  const queryClient = useQueryClient();
  const showRun = useShowRun();
  const github = useQuery({
    ...githubSurfaceQuery(workspaceId ?? ""),
    enabled: Boolean(workspaceId) && isActive,
  });
  const [fixes, setFixes] = useState<Record<string, FixState>>({});
  const refreshGithub = () => void github.refetch();
  const publish = usePublish(workspaceId, isActive, refreshGithub);
  const data = github.data;
  // The fresh read also feeds the thread header's GitHub chip.
  useEffect(() => {
    if (workspaceId && isGithubData(data))
      queryClient.setQueryData(THREAD_GITHUB_KEY(workspaceId), data);
  }, [queryClient, workspaceId, data]);

  const startFix = async (kind: string, id: number) => {
    if (!workspaceId) return;
    const key = `${kind}:${id}`;
    setFixes((current) => ({ ...current, [key]: { isBusy: true, error: "" } }));
    try {
      const run = await sendJson<Run>(`/workspaces/${workspaceId}/github/fix`, "POST", {
        kind,
        id: String(id),
        model: composerSetting("model"),
        effort: composerSetting("effort"),
        access: composerSetting("access"),
      });
      setFixes((current) => ({ ...current, [key]: { isBusy: false, error: "" } }));
      showRun(run);
    } catch (error) {
      setFixes((current) => ({ ...current, [key]: { isBusy: false, error: errorMessage(error) } }));
    }
  };
  const fixButton = (kind: string, id: number, label = "Arreglar con Claude", isQuiet = false) => {
    const fix = fixes[`${kind}:${id}`];
    return (
      <button
        type="button"
        className={`gh-fix${isQuiet ? " is-quiet" : ""}`}
        data-gh-fix={kind}
        data-gh-id={id}
        disabled={fix?.isBusy}
        title={fix?.error || undefined}
        onClick={() => void startFix(kind, id)}
      >
        {fix?.isBusy ? "Abriendo sesión…" : fix?.error ? "Reintentar" : label}
      </button>
    );
  };

  const body = (repo: GithubData) => {
    const pr = repo.pr;
    return (
      <>
        {publish.status ? (
          <PublishSection status={publish.status} github={repo} publish={publish} />
        ) : null}
        <div className="gh-head">
          <a href={repo.repo.url} target="_blank" rel="noopener">
            {repo.repo.name}
          </a>
          <button
            type="button"
            className="gh-refresh"
            data-gh-refresh=""
            aria-label="Actualizar"
            title="Actualizar"
            onClick={() => {
              publish.refreshPublish();
              refreshGithub();
            }}
          >
            <svg viewBox="0 0 24 24" width="14" height="14">
              <path d="M21 12a9 9 0 1 1-3-6.7L21 8"></path>
              <path d="M21 3v5h-5"></path>
            </svg>
          </button>
        </div>
        {pr ? (
          <div className="gh-pr-card" data-tone={pr.checks ?? "neutral"}>
            <a href={pr.url} target="_blank" rel="noopener">
              <span className="gh-pr-number">
                Tu rama · #{pr.number} · {GH_STATE_LABELS[pr.state] ?? pr.state}
              </span>
              <strong>{pr.title}</strong>
              <span className="gh-meta">
                {pr.branch}
                {pr.checks ? ` · ${GH_CHECK_LABELS[pr.checks]}` : ""}
              </span>
            </a>
            <div className="gh-pr-actions">
              {pr.reviewComments
                ? fixButton(
                    "pr-comments",
                    pr.number,
                    `Atender ${pluralComments(pr.reviewComments)}`,
                  )
                : null}
              {fixButton("review-pr", pr.number, "Revisar este PR", Boolean(pr.reviewComments))}
              {pr.reviewComments ? (
                <button
                  type="button"
                  className="gh-fix is-quiet"
                  data-pub-comments={pr.number}
                  onClick={() => publish.toggleComments(pr.number)}
                >
                  {publish.commentsPr ? "Ocultar comentarios" : "Responder comentarios"}
                </button>
              ) : null}
            </div>
            {publish.commentsPr ? (
              <ReviewComments prNumber={pr.number} comments={publish.comments} publish={publish} />
            ) : null}
          </div>
        ) : null}
        <Section
          title="Actions"
          empty="Sin corridas recientes."
          rows={repo.runs.map((run) => {
            const look = runLook(run);
            return (
              <div className="gh-row" key={run.id}>
                <i className="gh-dot" data-tone={look.tone}></i>
                <a className="gh-row-main" href={run.url} target="_blank" rel="noopener">
                  <span className="gh-title">{run.title}</span>
                  <span className="gh-meta">
                    {run.name} · {run.branch} · {timeOf(run.createdAt)}
                  </span>
                </a>
                {look.tone === "failure" ? (
                  fixButton("run", run.id)
                ) : (
                  <span className="gh-tag" data-tone={look.tone}>
                    {look.label}
                  </span>
                )}
              </div>
            );
          })}
        />
        <Section
          title="Issues asignados a ti"
          empty="No tienes issues abiertos en este repo."
          rows={repo.issues.map((issue) => (
            <div className="gh-row" key={issue.number}>
              <i className="gh-dot" data-tone="neutral"></i>
              <a className="gh-row-main" href={issue.url} target="_blank" rel="noopener">
                <span className="gh-title">
                  #{issue.number} {issue.title}
                </span>
                <span className="gh-meta">
                  {issue.labels.join(" · ") || "sin etiquetas"} · {timeOf(issue.updatedAt)}
                </span>
              </a>
              {fixButton("issue", issue.number)}
            </div>
          ))}
        />
        <Section
          title="Pull requests abiertos"
          empty="No hay PRs abiertos."
          rows={repo.prs.map((openPr) => (
            <div className="gh-row" key={openPr.number}>
              <i className="gh-dot" data-tone={openPr.isDraft ? "neutral" : "pending"}></i>
              <a className="gh-row-main" href={openPr.url} target="_blank" rel="noopener">
                <span className="gh-title">
                  #{openPr.number} {openPr.title}
                </span>
                <span className="gh-meta">
                  {openPr.author} · {openPr.branch} · {timeOf(openPr.updatedAt)}
                </span>
              </a>
              {fixButton("review-pr", openPr.number, "Revisar", true)}
            </div>
          ))}
        />
      </>
    );
  };

  return (
    <div className="surface-github" id="surface-github">
      {!data ? (
        github.isFetching ? (
          <div className="gh-empty">Leyendo GitHub…</div>
        ) : null
      ) : isGithubData(data) ? (
        body(data)
      ) : (
        <div className="gh-empty">
          Este workspace no es un repo de GitHub, o <code>gh</code> no tiene acceso.
        </div>
      )}
    </div>
  );
};
