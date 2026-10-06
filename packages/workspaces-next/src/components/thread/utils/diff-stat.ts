import type { ToolItem } from "../thread-types";
import { countLines } from "./count-lines";

export interface DiffStat {
  add: number;
  del: number;
}

export const diffStat = (tool: ToolItem): DiffStat | null => {
  const input = tool.input ?? {};
  if (tool.name === "Write") return { add: countLines(input.content), del: 0 };
  if (tool.name === "Edit") return { add: countLines(input.new_string), del: countLines(input.old_string) };
  if (tool.name === "MultiEdit" && Array.isArray(input.edits)) {
    return input.edits.reduce<DiffStat>((total, edit) => ({ add: total.add + countLines(edit.new_string), del: total.del + countLines(edit.old_string) }), { add: 0, del: 0 });
  }
  return null;
};
