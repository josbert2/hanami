import type { Permission, Run, Workspace } from "@/api/types";
import { AUTO_PAUSE_MS } from "@/constants";
import { runAttention } from "@/utils/run-attention";

export type WorkspaceRunState = "working" | "approval" | "finished" | "error" | "stopped" | null;

export interface LiveRuns {
  runs: Record<string, Run>;
  finishedRuns: Record<string, Run>;
  permissions: Record<string, Permission>;
}

export const runsOfWorkspace = ({ runs }: LiveRuns, workspaceId: string) => Object.values(runs).filter((run) => run.workspaceId === workspaceId);

export const workspaceRunState = (live: LiveRuns, workspaceId: string): WorkspaceRunState => {
  const active = runsOfWorkspace(live, workspaceId);
  if (active.some((run) => runAttention(run, live.permissions))) return "approval";
  if (active.length) return "working";
  return Object.values(live.finishedRuns).find((run) => run.workspaceId === workspaceId)?.state ?? null;
};

// "Trabajo" (the old default) and no group mean "En curso"; one with nothing running for over an hour drifts to
// "En pausa" until its next activity. The open one stays put so the list doesn't move under you. «Nunca en pausa»
// (workspace.neverPause, in its settings) keeps it in "En curso" no matter how long it sits idle.
export const categoryOf = (workspace: Workspace, live: LiveRuns, now: number, currentWorkspaceId: string | null) => {
  const group = !workspace.group || workspace.group === "Trabajo" ? "En curso" : workspace.group;
  if (group !== "En curso" || workspace.neverPause || workspace.id === currentWorkspaceId || runsOfWorkspace(live, workspace.id).length) return group;
  return now - (workspace.lastActivity ?? 0) > AUTO_PAUSE_MS ? "En pausa" : group;
};

// Over an hour with nothing running: the narrow bar drops it under the clock line. The open one and «Nunca en pausa»
// stay up.
export const isIdleWorkspace = (workspace: Workspace, live: LiveRuns, now: number, currentWorkspaceId: string | null) =>
  !workspace.neverPause && workspace.id !== currentWorkspaceId && !runsOfWorkspace(live, workspace.id).length && now - (workspace.lastActivity ?? 0) > AUTO_PAUSE_MS;

// Five minutes with nothing running: still in its place, but dimmed in the narrow bar.
const QUIET_MS = 5 * 60_000;
export const isQuietWorkspace = (workspace: Workspace, live: LiveRuns, now: number, currentWorkspaceId: string | null) =>
  workspace.id !== currentWorkspaceId && !runsOfWorkspace(live, workspace.id).length && now - (workspace.lastActivity ?? 0) > QUIET_MS;

export const isSubagentRun = (run: Run) => run.state === "working" && /^(?:preparando: )?delegando/i.test(run.activity ?? "");

// What a row's subline shows about its live runs, as plain values: rows stay memoized while another workspace's run
// changes (the whole live record would re-render every row on every run event).
export interface WorkspaceLiveInfo {
  workingCount: number;
  isSubagentOnly: boolean;
  isOnlyQuestions: boolean;
}

export const workspaceLiveInfo = (live: LiveRuns, workspaceId: string): WorkspaceLiveInfo => {
  const active = runsOfWorkspace(live, workspaceId);
  const working = active.filter((run) => run.state === "working");
  return {
    workingCount: working.length,
    isSubagentOnly: Boolean(working.length) && working.every(isSubagentRun),
    isOnlyQuestions: active.map((run) => runAttention(run, live.permissions)).filter(Boolean).every((attention) => attention === "question"),
  };
};
