import { SUBAGENT_DETAIL_STEPS } from "../thread-constants";
import type { LibraryAgent, TaskDetail, TaskRowStatus, ToolItem } from "../thread-types";
import { chipLabel, chipText } from "./tool-labels";
import { BOT_TURN_TOOL } from "./tool-status";

export interface SubagentStep extends TaskDetail {
  isFailed: boolean;
}

export interface SubagentCardData {
  key: string;
  agent?: LibraryAgent;
  // Turno de un bot en la sala: su nombre o id, para buscar su mascota.
  bot?: string;
  name: string;
  task: string;
  status: TaskRowStatus;
  stepCount: number;
  current: string;
  summary: string;
  output: string;
  steps: SubagentStep[];
  /** Pie al terminar, en lugar del de la sala (un bot al que le pasaste algo desde este chat). */
  foot?: string;
}

// The Agent tool's result comes wrapped: a hand-back preamble from the harness ("… The report follows:"), every line
// indented, and bookkeeping at the end (agentId, usage). Only the report is worth showing.
const HAND_BACK_END = /^[\s\S]*?The report follows:\s*\n/;

const cleanOutput = (output: string) => {
  const report = output.startsWith("[Subagent hand") ? output.replace(HAND_BACK_END, "") : output;
  const lines = report
    .replace(/<usage>[\s\S]*?<\/usage>/g, "")
    .split("\n")
    .filter((line) => !/^\s*agentId:/.test(line));
  const indent = Math.min(...lines.filter((line) => line.trim()).map((line) => line.match(/^ */)?.[0].length ?? 0));
  return lines
    .map((line) => line.slice(Number.isFinite(indent) ? indent : 0))
    .join("\n")
    .trim();
};

const plainText = (text: string) =>
  text
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/[#*_`>|-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

const botTurnCard = (tool: ToolItem): SubagentCardData => {
  const bot = String(tool.input?.bot ?? "");
  // La respuesta llega como «**Nombre:** texto»; el nombre ya está en la tarjeta.
  const output = tool.status === "running" ? "" : String(tool.output ?? "").replace(/^\*\*[^*]+:\*\*\s*/, "").trim();
  return {
    key: tool.id,
    bot,
    name: bot || "Bot",
    task: String(tool.input?.mensaje ?? "") || "Su turno en la sala",
    status: tool.status === "running" ? "running" : tool.status === "error" ? "failed" : "done",
    stepCount: 0,
    current: "Pensando su respuesta",
    summary: plainText(output),
    output,
    steps: [],
  };
};

export const subagentCard = (tool: ToolItem, agents: LibraryAgent[]): SubagentCardData => {
  if (tool.name === BOT_TURN_TOOL) return botTurnCard(tool);
  const children = tool.children ?? [];
  const agent = agents.find((candidate) => candidate.id === tool.input?.subagent_type);
  const last = children.at(-1);
  const output = tool.status === "running" ? "" : cleanOutput(tool.output ?? "");
  return {
    key: tool.id,
    agent,
    name: agent?.name ?? tool.input?.subagent_type ?? "Subagente",
    task: tool.input?.description || tool.summary || "Trabajando",
    status: tool.status === "running" ? "running" : tool.status === "error" ? "failed" : "done",
    stepCount: children.length,
    current: last ? [chipLabel(last), chipText(last)].filter(Boolean).join(" ") : "Empezando",
    summary: plainText(output),
    output,
    steps: children.slice(-SUBAGENT_DETAIL_STEPS).map((child) => ({ label: chipLabel(child), meta: chipText(child), isFailed: child.status === "error" })),
  };
};
