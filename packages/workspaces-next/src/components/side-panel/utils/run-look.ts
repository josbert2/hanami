import type { GithubWorkflowRun } from "../side-panel-types";

export interface RunLook {
  tone: "pending" | "success" | "failure" | "neutral";
  label: string;
}

export const runLook = (run: GithubWorkflowRun): RunLook => {
  if (run.status !== "completed") return { tone: "pending", label: "En curso" };
  if (run.conclusion === "success") return { tone: "success", label: "OK" };
  if (run.conclusion === "failure" || run.conclusion === "timed_out")
    return { tone: "failure", label: "Falló" };
  return { tone: "neutral", label: run.conclusion ?? "—" };
};
