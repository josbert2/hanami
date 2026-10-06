import type { Workspace } from "@/api/types";
import { SubIconOk, SubIconShield } from "@/components/icons/status-icons";
import { PixelLoader } from "@/components/loaders";
import { runAttention } from "@/utils/run-attention";
import { relativeTime } from "@/utils/relative-time";
import { isSubagentRun, type LiveRuns, runsOfWorkspace, type WorkspaceRunState } from "./workspace-status";

const ATTENTION_LABEL = { approval: "Esperando tu permiso", question: "Te pregunta" };

export const WorkspaceSubline = ({ workspace, runState, live, now }: { workspace: Workspace; runState: WorkspaceRunState; live: LiveRuns; now: number }) => {
  const active = runsOfWorkspace(live, workspace.id);
  if (runState === "approval") {
    const onlyQuestions = active.map((run) => runAttention(run, live.permissions)).filter(Boolean).every((attention) => attention === "question");
    return (
      <span className="workspace-sub is-approval">
        <SubIconShield />
        <span className="workspace-sub-text">{ATTENTION_LABEL[onlyQuestions ? "question" : "approval"]}</span>
      </span>
    );
  }
  if (runState === "working") {
    const working = active.filter((run) => run.state === "working");
    const loaderState = working.length && working.every(isSubagentRun) ? "subagent" : undefined;
    return (
      <span className="workspace-sub is-live" data-loader-state={loaderState}>
        <PixelLoader loaderState={loaderState} />
        <span className="workspace-sub-text">Trabajando{working.length > 1 ? ` · ${working.length} sesiones` : ""}</span>
      </span>
    );
  }
  if (runState === "finished") {
    return (
      <span className="workspace-sub is-done">
        <SubIconOk />
        <span className="workspace-sub-text">Listo</span>
      </span>
    );
  }
  if (runState === "error") return <span className="workspace-sub is-error">Se detuvo con un error</span>;
  return <span className="workspace-sub">{workspace.lastActivity ? relativeTime(workspace.lastActivity, now).replace(/^h/, "H") : "Sin sesiones todavía"}</span>;
};
