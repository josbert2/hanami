import type { FileDiff, ToolItem } from "../thread-types";
import { diffLines } from "./diff-lines";
import { diffStat } from "./diff-stat";

export const fileDiffs = (tools: ToolItem[]): FileDiff[] => {
  const byFile = new Map<string, FileDiff>();
  for (const tool of tools) {
    const diff = diffStat(tool);
    if (!diff || tool.status === "error") continue;
    const file = tool.summary || "archivo";
    const entry = byFile.get(file) ?? { file, name: file.split("/").pop() ?? file, add: 0, del: 0, lines: [] };
    entry.add += diff.add;
    entry.del += diff.del;
    entry.lines.push(...diffLines(tool));
    byFile.set(file, entry);
  }
  return [...byFile.values()];
};
