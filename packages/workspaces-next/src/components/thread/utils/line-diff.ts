import { DIFF_LCS_MAX_CELLS } from "../thread-constants";
import type { DiffRow } from "../thread-types";

// Line diff (LCS) between the old and new text: shared lines stay as context.
export const lineDiff = (oldText: unknown, newText: unknown): DiffRow[] => {
  const before = oldText ? String(oldText).split("\n") : [];
  const after = newText ? String(newText).split("\n") : [];
  if (before.length * after.length > DIFF_LCS_MAX_CELLS) {
    return [...before.map((text): DiffRow => ({ tone: "del", text })), ...after.map((text): DiffRow => ({ tone: "add", text }))];
  }
  const table = Array.from({ length: before.length + 1 }, () => new Array<number>(after.length + 1).fill(0));
  const cell = (row: number, column: number) => table[row]?.[column] ?? 0;
  for (let row = before.length - 1; row >= 0; row--) {
    const tableRow = table[row];
    if (!tableRow) continue;
    for (let column = after.length - 1; column >= 0; column--) {
      tableRow[column] = before[row] === after[column] ? cell(row + 1, column + 1) + 1 : Math.max(cell(row + 1, column), cell(row, column + 1));
    }
  }
  const rows: DiffRow[] = [];
  let beforeIndex = 0;
  let afterIndex = 0;
  while (beforeIndex < before.length || afterIndex < after.length) {
    if (beforeIndex < before.length && afterIndex < after.length && before[beforeIndex] === after[afterIndex]) {
      rows.push({ tone: "ctx", text: before[beforeIndex++] ?? "" });
      afterIndex++;
    } else if (afterIndex < after.length && (beforeIndex >= before.length || cell(beforeIndex, afterIndex + 1) > cell(beforeIndex + 1, afterIndex))) {
      rows.push({ tone: "add", text: after[afterIndex++] ?? "" });
    } else {
      rows.push({ tone: "del", text: before[beforeIndex++] ?? "" });
    }
  }
  return rows;
};
