import type { BoardCard, BoardStack } from "../board-types";
import { cardKey } from "./card-key";
import { cardTime } from "./card-time";

export type PendingEntry = { type: "stack"; stack: BoardStack; members: BoardCard[]; at: number } | { type: "card"; card: BoardCard; at: number };

// Pilas: pending cards dropped on each other read as one card; the rest keep their own place.
export const pendingEntries = (pending: BoardCard[], stacks: BoardStack[]): PendingEntry[] => {
  const byKey = new Map(pending.map((card) => [cardKey(card), card]));
  const used = new Set<string>();
  const entries: PendingEntry[] = [];
  for (const stack of stacks) {
    const members = stack.items.flatMap((item) => byKey.get(cardKey(item)) ?? []);
    if (members.length < 2) continue;
    for (const member of members) used.add(cardKey(member));
    entries.push({ type: "stack", stack, members, at: Math.max(...members.map(cardTime)) });
  }
  for (const card of pending) if (!used.has(cardKey(card))) entries.push({ type: "card", card, at: card.queuePosition ? Infinity - card.queuePosition : cardTime(card) });
  return entries.sort((first, second) => second.at - first.at);
};
