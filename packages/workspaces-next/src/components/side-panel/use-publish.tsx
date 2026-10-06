import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { confirmAction } from "./confirm-dialog";
import { publishQuery, reviewCommentsQuery } from "./side-panel-queries";
import type { GithubData, PublishStatus, ReviewComment } from "./side-panel-types";
import { errorMessage } from "./utils/error-message";
import { sendJson } from "./utils/send-json";

export type PublishAction = "suggest-commit" | "suggest-pr" | "commit" | "push" | "pr" | "reply";

export interface PublishDraft {
  commitMessage: string;
  prTitle: string;
  prBody: string;
  prDraft: boolean;
}

const EMPTY_DRAFT: PublishDraft = { commitMessage: "", prTitle: "", prBody: "", prDraft: false };
const GIT_WRITES: PublishAction[] = ["commit", "push", "pr"];

// Publicar (GitHub phase 3): commit, push, open a PR and reply to review comments. Claude suggests the texts; every
// action waits for a confirmation dialog that says exactly what will happen.
export const usePublish = (
  workspaceId: string | null,
  isActive: boolean,
  refreshGithub: () => void,
) => {
  const queryClient = useQueryClient();
  const publish = useQuery({
    ...publishQuery(workspaceId ?? ""),
    enabled: Boolean(workspaceId) && isActive,
  });
  const [draft, setDraft] = useState<PublishDraft>(EMPTY_DRAFT);
  const [busy, setBusy] = useState<PublishAction | "">("");
  const [error, setError] = useState("");
  const [commentsPr, setCommentsPr] = useState<number | null>(null);
  const comments = useQuery({
    ...reviewCommentsQuery(workspaceId ?? "", commentsPr ?? 0),
    enabled: Boolean(workspaceId && commentsPr),
  });
  const base = `/workspaces/${workspaceId}/publish`;

  const updateDraft = (patch: Partial<PublishDraft>) =>
    setDraft((current) => ({ ...current, ...patch }));
  const refreshPublish = () =>
    void queryClient.invalidateQueries({ queryKey: publishQuery(workspaceId ?? "").queryKey });

  const runPublish = async <Result,>(action: PublishAction, request: () => Promise<Result>) => {
    setBusy(action);
    setError("");
    try {
      return await request();
    } catch (failure) {
      setError(errorMessage(failure));
      return null;
    } finally {
      setBusy("");
    }
  };

  const runAction = async (
    action: Exclude<PublishAction, "reply">,
    status: PublishStatus,
    github: GithubData,
  ) => {
    if (busy || !workspaceId) return;
    if (action === "suggest-commit") {
      const suggestion = await runPublish(action, () =>
        sendJson<{ message?: string }>(`${base}/suggest-commit`, "POST", {}),
      );
      if (suggestion) updateDraft({ commitMessage: suggestion.message ?? "" });
    } else if (action === "suggest-pr") {
      const suggestion = await runPublish(action, () =>
        sendJson<{ title?: string; body?: string }>(`${base}/suggest-pr`, "POST", {}),
      );
      if (suggestion)
        updateDraft({ prTitle: suggestion.title ?? "", prBody: suggestion.body ?? "" });
    } else if (action === "commit") {
      if (!draft.commitMessage.trim()) setError("Escribe el mensaje o pídeselo a Claude.");
      else {
        const count = status.files.length;
        const isConfirmed = await confirmAction({
          title: `¿Commiteo ${count} ${count === 1 ? "archivo" : "archivos"} en ${status.branch}?`,
          detail: (
            <>
              <blockquote>{draft.commitMessage}</blockquote>
              <ul className="confirm-files">
                {status.files.map((file) => (
                  <li key={file.path}>
                    <i>{file.status}</i> {file.path}
                  </li>
                ))}
              </ul>
              <p>Entran todos los cambios (git add -A). No se sube nada todavía.</p>
            </>
          ),
          confirmLabel: "Commit",
        });
        if (
          isConfirmed &&
          (await runPublish(action, () =>
            sendJson(`${base}/commit`, "POST", { message: draft.commitMessage }),
          ))
        )
          updateDraft({ commitMessage: "" });
      }
    } else if (action === "push") {
      const target = status.upstream ?? `origin/${status.branch}`;
      const isConfirmed = await confirmAction({
        title: `¿Subo ${status.branch} a GitHub?`,
        detail: (
          <p>
            {status.ahead
              ? `${status.ahead} ${status.ahead === 1 ? "commit" : "commits"}`
              : "La rama"}{" "}
            a <b className="mono">{target}</b>
            {status.isDefaultBranch ? ", la rama principal: queda publicado directo" : ""}.
          </p>
        ),
        confirmLabel: "Push",
      });
      if (isConfirmed) await runPublish(action, () => sendJson(`${base}/push`, "POST", {}));
    } else if (!draft.prTitle.trim()) setError("Escribe el título del PR o pídeselo a Claude.");
    else {
      const isConfirmed = await confirmAction({
        title: `¿Creo el PR ${status.branch} → ${github.repo.defaultBranch}?`,
        detail: (
          <>
            <blockquote>
              <b>{draft.prTitle}</b>
              {draft.prDraft ? " (borrador)" : ""}
            </blockquote>
            <p>
              Se abre en {github.repo.name} con tu cuenta.
              {status.upstream
                ? ""
                : " La rama todavía no está en GitHub: súbela primero con Push."}
            </p>
          </>
        ),
        confirmLabel: "Crear PR",
      });
      const created = isConfirmed
        ? await runPublish(action, () =>
            sendJson<{ url: string }>(`${base}/pr`, "POST", {
              title: draft.prTitle,
              body: draft.prBody,
              draft: draft.prDraft,
            }),
          )
        : null;
      if (created) {
        setDraft((current) => ({ ...current, prTitle: "", prBody: "", prDraft: false }));
        window.open(created.url, "_blank", "noopener");
      }
    }
    refreshPublish();
    if (GIT_WRITES.includes(action)) refreshGithub();
  };

  const reply = async (prNumber: number, comment: ReviewComment, text: string) => {
    if (!text) return false;
    const isConfirmed = await confirmAction({
      title: "¿Respondo este comentario en GitHub?",
      detail: (
        <>
          <p>Se publica con tu cuenta en el PR #{prNumber}:</p>
          <blockquote>{text}</blockquote>
        </>
      ),
      confirmLabel: "Responder",
    });
    if (!isConfirmed) return false;
    const sent = await runPublish("reply", () =>
      sendJson(`${base}/reply`, "POST", { pr: prNumber, commentId: comment.id, body: text }),
    );
    if (sent) void comments.refetch();
    refreshPublish();
    return Boolean(sent);
  };

  return {
    status: publish.data ?? null,
    draft,
    updateDraft,
    busy,
    error,
    commentsPr,
    comments: commentsPr && comments.data ? comments.data : null,
    toggleComments: (prNumber: number) => setCommentsPr((current) => (current ? null : prNumber)),
    runAction,
    reply,
    refreshPublish,
  };
};

export type PublishState = ReturnType<typeof usePublish>;
