import type { Permission, Run } from "@/api/types";
import { RECENT_RUN_MS } from "../office-constants";
import type { WorkspaceStatus } from "../office-types";

const SUBAGENT_PATTERN = /subagente/i;

const fieldOf = (record: object, key: string): unknown => Reflect.get(record, key);
const textField = (record: object, key: string) => {
  const value = fieldOf(record, key);
  return typeof value === "string" ? value : "";
};
const endedAtOf = (run: Run) => {
  const value = fieldOf(run, "endedAt");
  return typeof value === "number" ? value : 0;
};

// What a workspace's Mochi is doing: answering you (a permission or a question), working, just finished or failed
// (for two minutes), or free.
export const workspaceStatus = (
  workspaceId: string,
  runs: Run[],
  finishedRuns: Run[],
  permissions: Permission[],
  now: number,
): WorkspaceStatus => {
  const live = runs.filter((run) => run.workspaceId === workspaceId);
  const permission = permissions.find(
    (candidate) => textField(candidate, "workspaceId") === workspaceId,
  );
  if (permission) {
    const isQuestion = permission.toolName === "AskUserQuestion";
    return {
      status: isQuestion ? "question" : "approval",
      run: live[0] ?? null,
      text: isQuestion
        ? "Te hace una pregunta"
        : `Quiere: ${textField(permission, "summary") || permission.toolName}`,
    };
  }
  const working = live[0];
  if (working)
    return {
      status: "working",
      run: working,
      text: working.activity || "Trabajando…",
      hasHelper: SUBAGENT_PATTERN.test(working.activity ?? ""),
    };
  const recent = finishedRuns
    .filter((run) => run.workspaceId === workspaceId && now - endedAtOf(run) < RECENT_RUN_MS)
    .sort((first, second) => endedAtOf(second) - endedAtOf(first))[0];
  if (recent?.state === "error")
    return { status: "error", run: recent, text: "Se trabó con un error" };
  if (recent?.state === "finished") return { status: "finished", run: recent, text: "¡Listo!" };
  return { status: "idle", run: null, text: "" };
};
