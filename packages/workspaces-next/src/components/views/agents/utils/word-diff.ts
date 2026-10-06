import { type DiffOp, lcsOps } from "./lcs-ops";

const tokens = (text: string) => text.split(/(\s+)/).filter((token) => token !== "");

// Neighbouring tokens of the same kind join into one run, as the legacy merged adjacent <ins>/<del>.
export const wordDiff = (before: string, after: string): DiffOp[] => {
  const runs: DiffOp[] = [];
  for (const op of lcsOps(tokens(before), tokens(after))) {
    const last = runs.at(-1);
    if (last && last.kind === op.kind) last.text += op.text;
    else runs.push({ ...op });
  }
  return runs;
};
