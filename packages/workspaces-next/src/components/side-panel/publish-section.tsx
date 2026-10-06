import { PUBLISH_FILES_SHOWN } from "./side-panel-constants";
import type { GithubData, PublishStatus } from "./side-panel-types";
import type { PublishAction, PublishState } from "./use-publish";

interface PublishSectionProps {
  status: PublishStatus;
  github: GithubData;
  publish: PublishState;
}

export const PublishSection = ({ status, github, publish }: PublishSectionProps) => {
  const { draft, updateDraft, busy, error, runAction } = publish;
  const label = (action: PublishAction, busyLabel: string, idle: string) =>
    busy === action ? busyLabel : idle;
  const fileCount = status.files.length;
  const canOpenPr =
    !status.isDefaultBranch && !github.pr && (status.ahead > 0 || Boolean(status.upstream));
  const run = (action: Exclude<PublishAction, "reply">) => () =>
    void runAction(action, status, github);
  return (
    <section className="gh-section gh-publish">
      <h3>Publicar</h3>
      <div className="pub-branch">
        <b className="mono">{status.branch}</b>
        {status.upstream ? (
          <>
            {" → "}
            <span className="mono">{status.upstream}</span>
          </>
        ) : (
          " · sin subir"
        )}
        <span>
          {fileCount} {fileCount === 1 ? "archivo" : "archivos"} sin commit · {status.ahead} por
          subir{status.behind ? ` · ${status.behind} por bajar` : ""}
        </span>
      </div>
      {error ? <p className="pub-error">{error}</p> : null}
      {fileCount ? (
        <>
          <div className="pub-files">
            {status.files.slice(0, PUBLISH_FILES_SHOWN).map((file) => (
              <span key={file.path}>
                <i data-status={file.status}>{file.status}</i>
                {file.path}
              </span>
            ))}
            {fileCount > PUBLISH_FILES_SHOWN ? (
              <span className="gh-meta">y {fileCount - PUBLISH_FILES_SHOWN} más</span>
            ) : null}
          </div>
          <textarea
            className="pub-input"
            id="pub-message"
            rows={3}
            placeholder="Mensaje del commit"
            value={draft.commitMessage}
            onChange={(event) => updateDraft({ commitMessage: event.target.value })}
          ></textarea>
          <div className="pub-actions">
            <button
              type="button"
              className="gh-fix is-quiet"
              data-pub="suggest-commit"
              onClick={run("suggest-commit")}
            >
              {label("suggest-commit", "Pensando…", "Sugerir con Claude")}
            </button>
            <button type="button" className="gh-fix" data-pub="commit" onClick={run("commit")}>
              {label("commit", "Commiteando…", "Commit")}
            </button>
          </div>
        </>
      ) : null}
      {status.ahead > 0 || (!status.upstream && !status.isDefaultBranch) ? (
        <div className="pub-actions">
          <button type="button" className="gh-fix" data-pub="push" onClick={run("push")}>
            {label(
              "push",
              "Subiendo…",
              status.ahead
                ? `Push · ${status.ahead} ${status.ahead === 1 ? "commit" : "commits"}`
                : "Push de la rama",
            )}
          </button>
        </div>
      ) : null}
      {status.isDefaultBranch ? (
        <p className="gh-none">Estás en {status.branch}: lo que subas va directo, sin PR.</p>
      ) : null}
      {canOpenPr ? (
        <div className="pub-pr">
          <input
            className="pub-input"
            id="pub-pr-title"
            type="text"
            placeholder="Título del PR"
            value={draft.prTitle}
            onChange={(event) => updateDraft({ prTitle: event.target.value })}
          />
          <textarea
            className="pub-input"
            id="pub-pr-body"
            rows={4}
            placeholder="Descripción"
            value={draft.prBody}
            onChange={(event) => updateDraft({ prBody: event.target.value })}
          ></textarea>
          <label className="pub-draft">
            <input
              type="checkbox"
              id="pub-pr-draft"
              checked={draft.prDraft}
              onChange={(event) => updateDraft({ prDraft: event.target.checked })}
            />{" "}
            Como borrador
          </label>
          <div className="pub-actions">
            <button
              type="button"
              className="gh-fix is-quiet"
              data-pub="suggest-pr"
              onClick={run("suggest-pr")}
            >
              {label("suggest-pr", "Pensando…", "Sugerir con Claude")}
            </button>
            <button type="button" className="gh-fix" data-pub="pr" onClick={run("pr")}>
              {label("pr", "Creando…", `Crear PR → ${github.repo.defaultBranch}`)}
            </button>
          </div>
        </div>
      ) : null}
    </section>
  );
};
