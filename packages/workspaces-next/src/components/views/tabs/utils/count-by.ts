import type { SavedTab } from "../tabs-types";

export const countBy = (tabs: SavedTab[], pick: (tab: SavedTab) => string | string[] | undefined) => {
  const counts = new Map<string, number>();
  for (const tab of tabs) for (const value of [pick(tab)].flat().filter((entry): entry is string => Boolean(entry))) counts.set(value, (counts.get(value) ?? 0) + 1);
  return [...counts.entries()].sort((first, second) => second[1] - first[1]);
};
