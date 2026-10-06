import type { ToolItem } from "../thread-types";

// A Bash that exits non-zero but printed output is not a failure (grep without matches gives 1): the code shows in gray.
export const softExit = (tool: ToolItem) => {
  if (tool.name !== "Bash" || tool.status !== "error") return null;
  const match = /^Exit code (\d+)\n([\s\S]*)/.exec(String(tool.output ?? ""));
  return match && (match[2] ?? "").trim() ? (match[1] ?? null) : null;
};

export const isFailure = (tool: ToolItem) => tool.status === "error" && !softExit(tool);
export const isPlumbing = (tool: ToolItem) => tool.name === "ToolSearch" && String(tool.input?.query ?? "").startsWith("select:");
export const TASK_TOOLS = new Set(["TaskCreate", "TaskUpdate", "TaskList", "TaskGet", "TodoWrite"]);
export const SUBAGENT_TOOLS = new Set(["Task", "Agent"]);
