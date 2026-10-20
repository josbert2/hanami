import { CodeTokens } from "./code-tokens";
import { CommentableDiffRow, useDiffCommentTarget } from "./diff-comment";
import { DIFF_MAX_ROWS } from "./thread-constants";
import type { DiffRow, ToolItem } from "./thread-types";
import { diffStat } from "./utils/diff-stat";
import { highlightCode } from "./utils/highlight-code";
import { lineDiff } from "./utils/line-diff";
import { shortSummary } from "./utils/tool-labels";

interface NumberedRow extends DiffRow {
  oldNumber: number | null;
  newNumber: number | null;
}

// Edit's result carries a `cat -n` snippet ("  13→code"): find where the new text starts to number the rows.
const startLineFor = (tool: ToolItem, firstNewLine: string | undefined) => {
  const snippet = [...String(tool.output ?? "").matchAll(/^\s*(\d+)[→\t](.*)$/gm)];
  const needle = (firstNewLine ?? "").trim();
  const hit = needle ? snippet.find((match) => (match[2] ?? "").trim() === needle) : undefined;
  return hit ? Number(hit[1]) : null;
};

const diffRowsOf = (tool: ToolItem) => {
  const input = tool.input ?? {};
  const edits = tool.name === "MultiEdit" && Array.isArray(input.edits) ? input.edits : [input];
  const rows: DiffRow[] = tool.name === "Write" ? lineDiff("", input.content) : edits.flatMap((edit, index): DiffRow[] => [...(index ? [{ tone: "gap" as const, text: "" }] : []), ...lineDiff(edit.old_string, edit.new_string)]);
  const firstAdded = rows.find((row) => row.tone !== "del" && row.tone !== "gap")?.text;
  const location = tool.location;
  let start = tool.name === "Write" ? 1 : (location?.startLine ?? startLineFor(tool, firstAdded));
  // One line of context on each side when the server could see the file.
  if (location && edits.length === 1) {
    if (location.before !== undefined && start !== null && start > 1) {
      rows.unshift({ tone: "ctx", text: location.before });
      start -= 1;
    }
    if (location.after !== undefined) rows.push({ tone: "ctx", text: location.after });
  }
  let oldNumber = start ?? 0;
  let newNumber = start ?? 0;
  const numbered = rows.map((row): NumberedRow => {
    if (row.tone === "gap") return { ...row, oldNumber: null, newNumber: null };
    const result = { ...row, oldNumber: row.tone !== "add" && start !== null ? oldNumber : null, newNumber: row.tone !== "del" && start !== null ? newNumber : null };
    if (row.tone !== "add") oldNumber++;
    if (row.tone !== "del") newNumber++;
    return result;
  });
  return numbered;
};

const DIFF_SIGNS: Record<DiffRow["tone"], string> = { add: "+", del: "-", ctx: "", gap: "" };

export const DiffCard = ({ tool }: { tool: ToolItem }) => {
  const rows = diffRowsOf(tool);
  const shown = rows.slice(0, DIFF_MAX_ROWS);
  const diff = diffStat(tool) ?? { add: 0, del: 0 };
  const path = tool.summary || shortSummary(tool);
  const comment = useDiffCommentTarget();
  return (
    <div className="diff-card">
      <div className="diff-card-head">
        <svg viewBox="0 0 24 24" width="14" height="14">
          <path d="m8 18-6-6 6-6M16 6l6 6-6 6" />
        </svg>
        <span className="diff-card-file">{shortSummary(tool)}</span>
        <span className="diff-card-stat">
          <span className="add">+{diff.add}</span> <span className="del">-{diff.del}</span>
        </span>
      </div>
      <div className="diff-card-body">
        {shown.map((row, index) =>
          row.tone === "gap" ? (
            <div key={index} className="diff-row is-gap">
              <span className="diff-no" />
              <span className="diff-no" />
              <span className="diff-sign" />
              <span className="diff-code">⋯</span>
            </div>
          ) : (
            <CommentableDiffRow
              key={index}
              path={path}
              line={{ ...row, tone: row.tone }}
              isOpen={comment.openKey === String(index)}
              onOpen={() => comment.open(String(index))}
              onClose={comment.close}
            >
              <span className="diff-no">{row.oldNumber ?? ""}</span>
              <span className="diff-no">{row.newNumber ?? ""}</span>
              <span className="diff-sign">{DIFF_SIGNS[row.tone]}</span>
              <span className="diff-code">{row.text ? <CodeTokens tokens={highlightCode(row.text)} /> : " "}</span>
            </CommentableDiffRow>
          ),
        )}
        {rows.length > shown.length ? <div className="diff-more">… {rows.length - shown.length} líneas más</div> : null}
      </div>
    </div>
  );
};
