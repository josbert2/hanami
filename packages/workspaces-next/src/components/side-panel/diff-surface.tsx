import { useQuery } from "@tanstack/react-query";
import { memo, useEffect, useRef } from "react";
import { notify } from "@/components/notify/notify";
import { CodeTokens } from "@/components/thread/code-tokens";
import { CommentableDiffRow, useDiffCommentTarget } from "@/components/thread/diff-comment";
import { highlightCode } from "@/components/thread/utils/highlight-code";
import { DIFF_FLASH_MS } from "./side-panel-constants";
import { diffQuery } from "./side-panel-queries";
import { useSidePanelStore } from "./side-panel-store";
import type { DiffFile } from "./side-panel-types";
import { ReviewBox } from "./review-box";
import { plural } from "./utils/plural";

interface DiffRowModel {
  tone: "gap" | "add" | "del" | "ctx";
  oldNumber: number | null;
  newNumber: number | null;
  text: string;
}

const HUNK_PATTERN = /^@@ -(\d+)(?:,\d+)? \+(\d+)/;

const diffRows = (lines: string[]) => {
  let oldNumber = 0;
  let newNumber = 0;
  const rows: DiffRowModel[] = [];
  for (const line of lines) {
    const hunk = HUNK_PATTERN.exec(line);
    if (hunk) {
      oldNumber = Number(hunk[1]);
      newNumber = Number(hunk[2]);
      rows.push({ tone: "gap", oldNumber: null, newNumber: null, text: line });
      continue;
    }
    if (line.startsWith("\\")) continue;
    const tone = line.startsWith("+") ? "add" : line.startsWith("-") ? "del" : "ctx";
    rows.push({
      tone,
      oldNumber: tone !== "add" ? oldNumber : null,
      newNumber: tone !== "del" ? newNumber : null,
      text: line.slice(1),
    });
    if (tone !== "add") oldNumber += 1;
    if (tone !== "del") newNumber += 1;
  }
  return rows;
};

const SIGNS: Record<DiffRowModel["tone"], string> = { add: "+", del: "-", ctx: "", gap: "" };

const DiffFileCard = memo(({ file }: { file: DiffFile }) => {
  const comment = useDiffCommentTarget();
  return (
    <details className="diff-card surface-diff-file" open>
      <summary className="diff-card-head">
        <svg viewBox="0 0 24 24" width="14" height="14">
          <path d="m8 18-6-6 6-6M16 6l6 6-6 6"></path>
        </svg>
        <span className="diff-card-file">{file.file}</span>
        <span className="diff-card-stat">
          {file.untracked ? (
            <span className="add">nuevo</span>
          ) : (
            <>
              <span className="add">+{file.add}</span> <span className="del">-{file.del}</span>
            </>
          )}
        </span>
      </summary>
      <div className="diff-card-body">
        {diffRows(file.lines).map((row, index) =>
          row.tone === "gap" ? (
            <div className="diff-row is-gap" key={index}>
              <span className="diff-no"></span>
              <span className="diff-no"></span>
              <span className="diff-sign"></span>
              <span className="diff-code">{row.text}</span>
            </div>
          ) : (
            <CommentableDiffRow
              key={index}
              path={file.file}
              line={{ ...row, tone: row.tone }}
              isOpen={comment.openKey === String(index)}
              onOpen={() => comment.open(String(index))}
              onClose={comment.close}
            >
              <span className="diff-no">{row.oldNumber ?? ""}</span>
              <span className="diff-no">{row.newNumber ?? ""}</span>
              <span className="diff-sign">{SIGNS[row.tone]}</span>
              <span className="diff-code">{row.text ? <CodeTokens tokens={highlightCode(row.text)} /> : " "}</span>
            </CommentableDiffRow>
          ),
        )}
      </div>
    </details>
  );
});

// Diff: every uncommitted file as a collapsible diff with old/new line numbers. "Diff sin commit" from Archivos opens
// it on that file.
export const DiffSurface = ({
  workspaceId,
  isActive,
}: {
  workspaceId: string | null;
  isActive: boolean;
}) => {
  const flashDiffFile = useSidePanelStore((state) => state.flashDiffFile);
  const boxRef = useRef<HTMLDivElement>(null);
  const diff = useQuery({
    ...diffQuery(workspaceId ?? ""),
    enabled: Boolean(workspaceId) && isActive,
  });
  const data = diff.isFetching ? undefined : diff.data;
  const total = (data?.files ?? []).reduce(
    (sum, file) => ({ add: sum.add + file.add, del: sum.del + file.del }),
    { add: 0, del: 0 },
  );

  useEffect(() => {
    if (!flashDiffFile || !data) return;
    useSidePanelStore.getState().setFlashDiffFile(null);
    const card = [
      ...(boxRef.current?.querySelectorAll<HTMLDetailsElement>(".surface-diff-file") ?? []),
    ].find((element) => element.querySelector(".diff-card-file")?.textContent === flashDiffFile);
    if (!card)
      return void notify({ kind: "info", title: "Ese archivo no tiene cambios sin commit" });
    card.open = true;
    card.scrollIntoView({ block: "start", behavior: "smooth" });
    card.classList.add("is-flash");
    window.setTimeout(() => card.classList.remove("is-flash"), DIFF_FLASH_MS);
  }, [flashDiffFile, data]);

  return (
    <div className="surface-diff" id="surface-diff" ref={boxRef}>
      {workspaceId ? <ReviewBox workspaceId={workspaceId} isHidden={!data?.files.length} /> : null}
      {!workspaceId || (!data && !diff.isFetching) ? null : !data ? (
        <div className="surface-empty">Cargando cambios…</div>
      ) : !data.files.length ? (
        <div className="surface-empty">{data.error ?? "No hay cambios sin commit."}</div>
      ) : (
        <>
          <div className="surface-diff-head">
            {data.files.length} archivo{plural(data.files.length, "", "s")}{" "}
            <span className="add">+{total.add}</span> <span className="del">−{total.del}</span>
          </div>
          {data.files.map((file) => (
            <DiffFileCard key={file.file} file={file} />
          ))}
        </>
      )}
    </div>
  );
};
