import { diffStat } from "@/components/thread/utils/diff-stat";
import type { ThreadItem, ToolItem } from "@/components/thread/thread-types";

const isEditTool = (item: ThreadItem): item is ToolItem =>
  item.kind === "tool" && Boolean(diffStat(item)) && item.status !== "error";

export const claudeEditsFor = (items: ThreadItem[], relativePath: string) =>
  items.filter(isEditTool).filter((tool) => {
    const target = String(tool.input?.file_path ?? tool.input?.path ?? tool.summary ?? "");
    return target === relativePath || target.endsWith(`/${relativePath}`);
  });
