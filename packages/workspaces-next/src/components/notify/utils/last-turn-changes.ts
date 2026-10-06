import type { ThreadItem, ToolItem } from "@/components/thread/thread-types";
import { fileDiffs } from "@/components/thread/utils/file-diffs";

// What the last turn of a session changed: the edit tools after the last message you sent.
export const lastTurnChanges = (items: ThreadItem[]) => {
  const lastPrompt = items.map((item) => item.kind === "text" && item.role === "user").lastIndexOf(true);
  const tools = items.slice(lastPrompt + 1).filter((item): item is ToolItem => item.kind === "tool");
  const files = fileDiffs(tools);
  return {
    count: files.length,
    add: files.reduce((total, file) => total + file.add, 0),
    del: files.reduce((total, file) => total + file.del, 0),
  };
};
