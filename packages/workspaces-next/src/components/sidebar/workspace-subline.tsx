import type { Workspace } from "@/api/types";
import { SubIconOk, SubIconShield } from "@/components/icons/status-icons";
import { PixelLoader } from "@/components/loaders";
import { relativeTime } from "@/utils/relative-time";
import type { WorkspaceLiveInfo, WorkspaceRunState } from "./workspace-status";

const ATTENTION_LABEL = { approval: "Esperando tu permiso", question: "Te pregunta" };

// How many sessions it has, in words: the sidebar shows it under the name instead of a loose number by its side.
const sessionsLabel = (count: number) => (count === 1 ? "1 sesión" : `${count} sesiones`);

export const WorkspaceSubline = ({ workspace, runState, workingCount, isSubagentOnly, isOnlyQuestions: onlyQuestions, now, sessionCount = 0 }: { workspace: Workspace; runState: WorkspaceRunState; now: number; sessionCount?: number } & WorkspaceLiveInfo) => {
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
      <span className="workspace-sub is-live" data-loader-state={loaderState} title={workingCount > 1 ? `Trabajando · ${workingCount} sesiones` : "Trabajando"}>
        <PixelLoader loaderState={loaderState} />
        <span className="workspace-sub-text is-shimmer">Trabajando</span>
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
  const when = workspace.lastActivity ? relativeTime(workspace.lastActivity, now).replace(/^h/, "H") : "";
  if (!sessionCount) return <span className="workspace-sub">{when || "Sin sesiones todavía"}</span>;
  return (
    <span className="workspace-sub">
      <span className="workspace-sub-count">{sessionsLabel(sessionCount)}</span>
      {when ? <span className="workspace-sub-when">{when}</span> : null}
    </span>
  );
};
