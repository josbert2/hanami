import type { Workspace } from "@/api/types";
import { SubIconOk, SubIconShield } from "@/components/icons/status-icons";
import { PixelLoader } from "@/components/loaders";
import { relativeTime } from "@/utils/relative-time";
import type { WorkspaceLiveInfo, WorkspaceRunState } from "./workspace-status";

const ATTENTION_LABEL = { approval: "Esperando tu permiso", question: "Te pregunta" };

export const WorkspaceSubline = ({ workspace, runState, workingCount, isSubagentOnly, isOnlyQuestions: onlyQuestions, now }: { workspace: Workspace; runState: WorkspaceRunState; now: number } & WorkspaceLiveInfo) => {
  if (runState === "approval") {
    return (
      <span className="workspace-sub is-approval">
        <SubIconShield />
        <span className="workspace-sub-text">{ATTENTION_LABEL[onlyQuestions ? "question" : "approval"]}</span>
      </span>
    );
  }
  if (runState === "working") {
    const loaderState = isSubagentOnly ? "subagent" : undefined;
    return (
      <span className="workspace-sub is-live" data-loader-state={loaderState}>
        <PixelLoader loaderState={loaderState} />
        <span className="workspace-sub-text">Trabajando{workingCount > 1 ? ` · ${workingCount} sesiones` : ""}</span>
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
