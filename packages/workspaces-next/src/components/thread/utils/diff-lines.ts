import type { DiffLine, ToolItem } from "../thread-types";

const linesOf = (text: unknown, tone: DiffLine["tone"]): DiffLine[] => (text ? String(text).split("\n").map((line) => ({ text: line, tone })) : []);

export const diffLines = (tool: ToolItem): DiffLine[] => {
  const input = tool.input ?? {};
  if (tool.name === "Write") return linesOf(input.content, "add");
  if (tool.name === "Edit") return [...linesOf(input.old_string, "del"), ...linesOf(input.new_string, "add")];
  if (tool.name === "MultiEdit" && Array.isArray(input.edits)) return input.edits.flatMap((edit) => [...linesOf(edit.old_string, "del"), ...linesOf(edit.new_string, "add")]);
  return [];
};
