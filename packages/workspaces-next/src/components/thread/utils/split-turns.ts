import type { ThreadEntry, ThreadTurn } from "../thread-types";

export const isUserEntry = (entry: ThreadEntry) => entry.type === "item" && entry.item.kind === "text" && entry.item.role === "user";

export const splitTurns = (entries: ThreadEntry[]): ThreadTurn[] => {
  const turns: ThreadTurn[] = [];
  for (const entry of entries) {
    const lastTurn = turns.at(-1);
    if (entry.type === "item" && isUserEntry(entry)) turns.push({ key: entry.item.id, user: entry, rest: [] });
    else if (!lastTurn) turns.push({ key: "turn-0", user: null, rest: [entry] });
    else lastTurn.rest.push(entry);
  }
  return turns;
};
