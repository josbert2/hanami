import { useQuery } from "@tanstack/react-query";
import { workspacesQuery } from "@/api/queries";
import { SummaryCard } from "./summary-card";
import { SUMMARY_COMMITS_PER_REPO, SUMMARY_DIRTY_FILES_SHOWN, SUMMARY_SMALL_ICON_SIZE_PX } from "./summary-constants";
import { BranchIcon, FileIcon } from "./summary-icons";
import type { DaySummary, SummaryGit, SummaryPeriod, SummaryWorkspace } from "./summary-types";
import { clockLabel } from "./utils/clock-label";
import { countLabel } from "./utils/count-label";
import { shortPath } from "./utils/short-path";

interface RepoBlockProps {
  workspace: SummaryWorkspace;
  git: SummaryGit;
  branch: string | undefined;
  noCommitsLabel: string;
}

interface SummaryCodeProps {
  summary: DaySummary;
  period: SummaryPeriod;
}

const RepoBlock = ({ workspace, git, branch, noCommitsLabel }: RepoBlockProps) => {
  const shownCommits = git.commits.slice(0, SUMMARY_COMMITS_PER_REPO);
  const hiddenCommits = git.commits.length - shownCommits.length;
  const dirtyNames = git.dirty.slice(0, SUMMARY_DIRTY_FILES_SHOWN).map(shortPath).join(", ");
  return (
    <div className="summary-repo">
      <div className="summary-repo-head">
        <i className="summary-dot" style={{ "--dot": workspace.color }}></i>
        <b>{workspace.name}</b>
        {branch ? <span className="summary-branch">{branch}</span> : null}
        <span className="summary-count">{git.commits.length ? countLabel(git.commits.length, "commit", "commits") : noCommitsLabel}</span>
      </div>
      {shownCommits.length ? (
        <ul className="summary-commits">
          {shownCommits.map((commit) => (
            <li key={commit.sha}>
              <span className="summary-time">{clockLabel(commit.at)}</span>
              <span className="summary-sha">{commit.sha}</span>
              <span className="summary-commit-subject" title={commit.subject}>
                {commit.subject}
              </span>
            </li>
          ))}
          {hiddenCommits > 0 ? (
            <li className="is-more">
              <span className="summary-time"></span>
              <span className="summary-commit-subject">{`y ${countLabel(hiddenCommits, "commit más", "commits más")}`}</span>
            </li>
          ) : null}
        </ul>
      ) : null}
      {git.dirty.length ? (
        <p className="summary-dirty" title={git.dirty.join("\n")}>
          <FileIcon sizePx={SUMMARY_SMALL_ICON_SIZE_PX} />
          <span>{`${countLabel(git.dirty.length, "archivo sin commit", "archivos sin commit")}: ${dirtyNames}${git.dirty.length > SUMMARY_DIRTY_FILES_SHOWN ? "…" : ""}`}</span>
        </p>
      ) : null}
    </div>
  );
};

export const SummaryCode = ({ summary, period }: SummaryCodeProps) => {
  const branchById = useQuery({ ...workspacesQuery, select: (workspaces) => new Map(workspaces.map((workspace) => [workspace.id, workspace.git?.branch])) }).data;
  const repos = summary.workspaces.flatMap((workspace) => (workspace.git && (workspace.git.commits.length || workspace.git.dirty.length) ? [{ workspace, git: workspace.git }] : []));
  const noCommitsLabel = period === "today" ? "sin commits hoy" : "sin commits nuevos";
  return (
    <SummaryCard
      icon={<BranchIcon />}
      title="Código"
      aside={<span className="summary-count">{`${countLabel(summary.totals.commits, "commit", "commits")} · ${summary.totals.dirty} sin commit`}</span>}
    >
      {repos.length ? (
        repos.map(({ workspace, git }) => <RepoBlock key={workspace.workspaceId} workspace={workspace} git={git} branch={branchById?.get(workspace.workspaceId)} noCommitsLabel={noCommitsLabel} />)
      ) : (
        <ul className="summary-rows">
          <li className="summary-row is-ghost">
            <span className="summary-time">--:--</span>
            <span className="summary-row-text">
              <b>{period === "today" ? "Ningún commit hoy" : "Ningún commit desde la última vez"}</b>
              <em>Los commits de tus workspaces aparecen aquí con su hora y su mensaje.</em>
            </span>
          </li>
        </ul>
      )}
    </SummaryCard>
  );
};
