import { memo, useCallback } from "react";
import { ArtefactoCards, isArtefactoTool } from "./artefacto-cards";
import { ChangesBar } from "./changes-bar";
import { SubagentCards } from "./subagent-cards";
import { TaskRows } from "./task-rows";
import { TraceChevron } from "./thread-icons";
import type { LibraryAgent, TaskRowData, TraceEntry } from "./thread-types";
import { useThreadUiStore } from "./thread-ui-store";
import { TraceRow } from "./trace-row";
import { useEnterClass } from "./use-enter-class";
import { fileDiffs } from "./utils/file-diffs";
import { kbTool } from "./utils/kb-tool";
import { subagentCard } from "./utils/subagent-card";
import { ACTIVE_VERBS, shortSummary } from "./utils/tool-labels";
import { isFailure, isPlumbing, SUBAGENT_TOOLS, TASK_TOOLS } from "./utils/tool-status";

interface TraceProps {
  trace: TraceEntry;
  agents: LibraryAgent[];
  taskRows: TaskRowData[] | null;
  onOpenDiff: (trace: TraceEntry, file: string | null) => void;
}

// Consecutive tool calls in one trace: open while Claude works, settled into one line when it's done, expandable any time.
export const Trace = memo(({ trace, agents, taskRows, onOpenDiff }: TraceProps) => {
  const { enterClass, onAnimationEnd } = useEnterClass(`trace-${trace.id}`);
  const running = trace.tools.find((tool) => tool.status === "running");
  const isWorking = Boolean(running);
  const runningKb = running ? kbTool(running) : null;
  const isExpanded = useThreadUiStore((state) => state.traceExpanded[trace.id] ?? isWorking);
  const openTraceRows = useThreadUiStore((state) => state.openTraceRows);
  const setToggle = useThreadUiStore((state) => state.setToggle);
  const toggleRow = useCallback((toolId: string, isOpen: boolean) => setToggle("openTraceRows", toolId, isOpen), [setToggle]);
  const errors = trace.tools.filter(isFailure).length;
  const count = trace.tools.length;
  const files = isWorking ? [] : fileDiffs(trace.tools);
  const subagentCards = trace.tools.filter((tool) => SUBAGENT_TOOLS.has(tool.name)).map((tool) => subagentCard(tool, agents));
  return (
    <div className={`trace${enterClass}`} onAnimationEnd={onAnimationEnd} data-trace={trace.id} data-working={isWorking} data-expanded={isExpanded}>
      <button type="button" className="trace-header" data-trace-toggle={trace.id} aria-expanded={isExpanded} onClick={() => setToggle("traceExpanded", trace.id, !isExpanded)}>
        <TraceChevron />
        {running ? (
          <span className="trace-label shimmer">{runningKb ? `${runningKb.doing}${runningKb.detail ? ` · ${runningKb.detail}` : ""}` : `${ACTIVE_VERBS[running.name] ?? "Usando herramientas"}${running.name !== "Bash" && running.summary ? ` ${shortSummary(running)}` : ""}`}</span>
        ) : (
          <span className="trace-label">
            {count} herramienta{count === 1 ? "" : "s"}
            {errors ? (
              <>
                {" "}
                <span className="trace-errors">· {errors} con error</span>
              </>
            ) : null}
          </span>
        )}
      </button>
      <div className="trace-body">
        <div className="trace-clip">
          <div className="chip-rows">
            {trace.tools
              .filter((tool) => !TASK_TOOLS.has(tool.name) && !SUBAGENT_TOOLS.has(tool.name) && !isPlumbing(tool))
              .map((tool) => (
                <TraceRow key={tool.id} tool={tool} isOpen={openTraceRows[tool.id] ?? false} onToggle={toggleRow} />
              ))}
          </div>
        </div>
      </div>
      <ArtefactoCards tools={trace.tools.filter(isArtefactoTool)} />
      <SubagentCards cards={subagentCards} />
      {taskRows ? <TaskRows rows={taskRows} /> : null}
      {files.length ? <ChangesBar trace={trace} files={files} onOpenDiff={onOpenDiff} /> : null}
    </div>
  );
});
