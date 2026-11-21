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
// mcp__sala__turno_de: el moderador de una sala le da el turno a un bot; sale como tarjeta, con la mascota del bot.
export const BOT_TURN_TOOL = "mcp__sala__turno_de";
export const SUBAGENT_TOOLS = new Set(["Task", "Agent", BOT_TURN_TOOL]);
