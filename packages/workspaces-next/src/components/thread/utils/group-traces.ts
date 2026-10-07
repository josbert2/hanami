import type { ThreadEntry, ThreadItem, TraceEntry } from "../thread-types";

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

// The same grouping, but a trace whose tools didn't change keeps its object from the last pass: its memoized row
// skips the render, so a tool event re-renders only the trace it touched instead of every trace in the thread.
export const groupTracesKeeping = (items: ThreadItem[], previous: Map<string, TraceEntry>) => {
  const kept = new Map<string, TraceEntry>();
  const entries = groupTraces(items).map((entry) => {
    if (entry.type !== "trace") return entry;
    const old = previous.get(entry.id);
    const trace = old && old.tools.length === entry.tools.length && old.tools.every((tool, index) => tool === entry.tools[index]) ? old : entry;
    kept.set(trace.id, trace);
    return trace;
  });
  return { entries, kept };
};
