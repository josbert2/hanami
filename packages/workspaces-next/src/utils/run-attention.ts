import type { Permission, Run } from "@/api/types";

export const runAttention = (run: Run, permissions: Record<string, Permission>): "approval" | "question" | null => {
  const pending = Object.values(permissions).filter((permission) => permission.runId === run.runId);
  if (pending.some((permission) => permission.toolName !== "AskUserQuestion")) return "approval";
  if (pending.length) return "question";
  return run.state === "approval" ? "approval" : null;
};
