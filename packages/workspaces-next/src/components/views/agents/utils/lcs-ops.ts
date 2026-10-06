import { LCS_MAX_CELLS } from "../agents-constants";

export type DiffKind = "same" | "ins" | "del";

export interface DiffOp {
  kind: DiffKind;
  text: string;
}

export const lcsOps = (first: string[], second: string[]): DiffOp[] => {
  const rows = first.length;
  const cols = second.length;
  if (rows * cols > LCS_MAX_CELLS)
    return [
      ...first.map((text): DiffOp => ({ kind: "del", text })),
      ...second.map((text): DiffOp => ({ kind: "ins", text })),
    ];
  const table = Array.from({ length: rows + 1 }, () => new Uint16Array(cols + 1));
  const cell = (row: number, col: number) => table[row]?.[col] ?? 0;
  for (let row = rows - 1; row >= 0; row--) {
    const tableRow = table[row];
    if (!tableRow) continue;
    for (let col = cols - 1; col >= 0; col--)
      tableRow[col] =
        first[row] === second[col]
          ? cell(row + 1, col + 1) + 1
          : Math.max(cell(row + 1, col), cell(row, col + 1));
  }
  const ops: DiffOp[] = [];
  let row = 0;
  let col = 0;
  while (row < rows && col < cols) {
    if (first[row] === second[col]) {
      ops.push({ kind: "same", text: first[row] ?? "" });
      row++;
      col++;
    } else if (cell(row + 1, col) >= cell(row, col + 1))
      ops.push({ kind: "del", text: first[row++] ?? "" });
    else ops.push({ kind: "ins", text: second[col++] ?? "" });
  }
  while (row < rows) ops.push({ kind: "del", text: first[row++] ?? "" });
  while (col < cols) ops.push({ kind: "ins", text: second[col++] ?? "" });
  return ops;
};
