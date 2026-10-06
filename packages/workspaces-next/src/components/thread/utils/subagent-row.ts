import { SUBAGENT_DETAIL_STEPS } from "../thread-constants";
import type { LibraryAgent, TaskRowData, ToolItem } from "../thread-types";
import { chipLabel, chipText } from "./tool-labels";

export const subagentRow = (tool: ToolItem, index: number, agents: LibraryAgent[]): TaskRowData => {
  const steps = tool.children ?? [];
  const agent = agents.find((candidate) => candidate.id === tool.input?.subagent_type);
  const description = tool.input?.description;
  return {
    key: tool.id,
    agent,
    label: agent ? `${agent.name}: ${description || "trabajando"}` : description || tool.summary || "Subagente",
    amount: steps.length ? `${steps.length} paso${steps.length === 1 ? "" : "s"}` : (tool.input?.subagent_type ?? ""),
    status: tool.status === "running" ? "running" : tool.status === "error" ? "failed" : "done",
    step: index + 1,
    details: steps.slice(-SUBAGENT_DETAIL_STEPS).map((child) => ({ label: chipLabel(child), meta: chipText(child) })),
  };
};
