import type { ThreadEntry, ThreadItem } from "../thread-types";

// Consecutive tool calls fold into one trace.
export const groupTraces = (items: ThreadItem[]): ThreadEntry[] => {
  const entries: ThreadEntry[] = [];
  for (const item of items) {
    const last = entries.at(-1);
    if (item.kind === "tool") {
      if (last?.type === "trace") last.tools.push(item);
      else entries.push({ type: "trace", id: item.id, tools: [item] });
    } else {
      entries.push({ type: "item", item });
    }
  }
  return entries;
};
