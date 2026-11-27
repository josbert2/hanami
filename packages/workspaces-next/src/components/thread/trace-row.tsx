import { memo } from "react";
import { DiffCard } from "./diff-card";
import { ShellCode } from "./shell-code";
import { TRACE_ROW_DETAIL_LINES } from "./thread-constants";
import { ChipIcon, RowChevron } from "./thread-icons";
import type { ToolItem } from "./thread-types";
import { useEnterClass } from "./use-enter-class";
import { diffLines } from "./utils/diff-lines";
import { kbTool } from "./utils/kb-tool";
import { chipLabel, chipText, MONO_TOOLS, toolIconKind, writingCount } from "./utils/tool-labels";
import { softExit } from "./utils/tool-status";

const MONO_DETAIL_TOOLS = ["Bash", "Read", "Grep", "Glob"];

interface TraceRowProps {
  tool: ToolItem;
  isOpen: boolean;
  onToggle: (toolId: string, isOpen: boolean) => void;
}

// Each call is a compact row: icon (a chevron on hover), what it did, and a chip with the file or command.
export const TraceRow = memo(({ tool, isOpen, onToggle }: TraceRowProps) => {
  const { enterClass, onAnimationEnd } = useEnterClass(tool.id);
  const isRunning = tool.status === "running";
  const editLines = diffLines(tool).slice(0, TRACE_ROW_DETAIL_LINES);
  const outputLines = String(tool.output ?? "")
    .split("\n")
    .filter((line) => line.trim())
    .slice(0, TRACE_ROW_DETAIL_LINES);
  const detail = editLines.length ? editLines.map((line) => line.text) : outputLines;
  const isMonoDetail = editLines.length > 0 || MONO_DETAIL_TOOLS.includes(tool.name);
  const text = chipText(tool);
  const exitCode = softExit(tool);
  const hasDetail = detail.length > 0;
  // La base de conocimiento: «Consultando conocimiento» con brillo mientras corre y el título en prosa, no en mono.
  const isKb = Boolean(kbTool(tool));
  return (
    <div className={`chip-row-wrap${enterClass}`} onAnimationEnd={onAnimationEnd}>
      <button type="button" className="chip-row" data-trace-row={tool.id} aria-expanded={isOpen} data-status={tool.status} data-empty={hasDetail ? undefined : ""} onClick={() => hasDetail && onToggle(tool.id, !isOpen)}>
        <span className="chip-icon">
          {isRunning ? (
            <span className="trace-spinner" />
          ) : (
            <>
              <ChipIcon kind={toolIconKind(tool)} />
              <RowChevron />
            </>
          )}
        </span>
        <span className={`chip-label${isKb && isRunning ? " shimmer" : ""}`}>{chipLabel(tool)}</span>
        {text ? (
          <span className={`chip${MONO_TOOLS.has(tool.name) && !isKb ? " mono" : ""}`} title={tool.summary ?? ""}>
            {tool.name === "Bash" && !isKb ? <span className="chip-shell"><ShellCode command={text} /></span> : text}
          </span>
        ) : null}
        {tool.pending && tool.writing?.chars ? <span className="chip-writing-count">{writingCount(tool.writing.chars)}</span> : null}
        {exitCode ? <span className="chip-exit">código {exitCode}</span> : tool.status === "error" ? <span className="chip-failed">falló</span> : null}
      </button>
      {tool.pending && tool.writing?.preview ? <div className="chip-writing mono">{tool.writing.preview}</div> : null}
      <div className="chip-detail">
        <div className="chip-detail-clip">
          {editLines.length ? (
            <DiffCard tool={tool} />
          ) : (
            <div className={`chip-detail-lines${isMonoDetail ? " mono" : ""}`}>
              {detail.map((line, index) => (
                <span key={index}>{line}</span>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
});
