import { type ReactNode, useRef } from "react";
import { formatWhen } from "@/utils/format-when";
import { ChangesBar } from "./changes-bar";
import { RESUME_GAP_MS } from "./thread-constants";
import { ClockIcon, FoldChevron } from "./thread-icons";
import { ThreadItem, type ThreadItemContext } from "./thread-item";
import type { LibraryAgent, TaskRowData, ThreadEntry, ThreadTurn, TraceEntry } from "./thread-types";
import { useIsPaneActive } from "./thread-pane-context";
import { useThreadUiStore } from "./thread-ui-store";
import { Trace } from "./trace";
import { fileDiffs } from "./utils/file-diffs";
import { formatGap } from "./utils/format-gap";
import { formatWorked } from "./utils/format-worked";
import { isFailure } from "./utils/tool-status";

export interface TurnsContext extends ThreadItemContext {
  agents: LibraryAgent[];
  taskCard: { traceId: string | null; rows: TaskRowData[] };
  onOpenDiff: (trace: TraceEntry, file: string | null) => void;
}

interface ThreadTurnsProps {
  turns: ThreadTurn[];
  hasLiveRun: boolean;
  context: TurnsContext;
  /** Lo que va justo después de un turno (las tareas que pasaste a un bot en ese momento); -1 es antes del primero. */
  afterTurn?: (turnIndex: number) => ReactNode[];
}

const ResumeDivider = ({ gap, at, label }: { gap: number; at: number; label: string }) => (
  <div className="resume-divider" role="separator">
    <span>
      <ClockIcon />
      {label} · <b>{formatGap(gap)} después</b> · {formatWhen(at)}
    </span>
  </div>
);

// Traces keep their object while their tools don't change, so their file list is computed once and ChangesBar's memo holds.
const filesByTrace = new WeakMap<TraceEntry, ReturnType<typeof fileDiffs>>();
const filesOf = (trace: TraceEntry) => {
  let files = filesByTrace.get(trace);
  if (!files) {
    files = fileDiffs(trace.tools);
    filesByTrace.set(trace, files);
  }
  return files;
};

const entryKey = (entry: ThreadEntry) => (entry.type === "trace" ? `trace-${entry.id}` : entry.item.id);
const entryAt = (entry: ThreadEntry) => (entry.type === "item" ? entry.item.at : undefined);

// Turns: once a turn is over its tool calls fold into one "Trabajó 1 m 12 s · 8 herramientas" row above the answer,
// the files it changed stay visible below the row, and a long pause gets a divider. The running turn never folds.
export const ThreadTurns = ({ turns, hasLiveRun, context, afterTurn }: ThreadTurnsProps) => {
  // A thread kept hidden doesn't render for the folds you open in the one on screen.
  const isActive = useIsPaneActive();
  const shownFoldsRef = useRef<Record<string, boolean> | null>(null);
  const liveFolds = useThreadUiStore((state) => (isActive ? state.openTurnFolds : null));
  const openTurnFolds = liveFolds ?? shownFoldsRef.current ?? {};
  shownFoldsRef.current = openTurnFolds;
  const setToggle = useThreadUiStore((state) => state.setToggle);
  let lastAt: number | null = null;
  const renderEntry = (entry: ThreadEntry): ReactNode[] => {
    const at = entryAt(entry);
    let divider: ReactNode = null;
    if (at && lastAt && at - lastAt >= RESUME_GAP_MS && entry.type === "item") {
      const label = entry.item.kind === "text" && entry.item.role === "user" ? "Retomaste la sesión" : "Claude siguió";
      divider = <ResumeDivider key={`${entryKey(entry)}-pause`} gap={at - lastAt} at={at} label={label} />;
    }
    if (at) lastAt = at;
    const body =
      entry.type === "trace" ? (
        <Trace key={entryKey(entry)} trace={entry} agents={context.agents} taskRows={entry.id === context.taskCard.traceId ? context.taskCard.rows : null} onOpenDiff={context.onOpenDiff} />
      ) : (
        <ThreadItem key={entryKey(entry)} item={entry.item} context={context} />
      );
    return divider ? [divider, body] : [body];
  };
  const before = afterTurn?.(-1) ?? [];
  return [...before, ...turns.flatMap((turn, index): ReactNode[] => [...turnNodes(turn, index), ...(afterTurn?.(index) ?? [])])];
  function turnNodes(turn: ThreadTurn, index: number): ReactNode[] {
    const head = turn.user ? renderEntry(turn.user) : [];
    const traces = turn.rest.filter((entry): entry is TraceEntry => entry.type === "trace");
    const isLive = hasLiveRun && index === turns.length - 1;
    if (isLive || !traces.length || traces.some((trace) => trace.tools.some((tool) => tool.status === "running"))) {
      return [...head, ...turn.rest.flatMap(renderEntry)];
    }
    const isOpen = openTurnFolds[turn.key] ?? false;
    const toolCount = traces.reduce((total, trace) => total + trace.tools.length, 0);
    const errors = traces.reduce((total, trace) => total + trace.tools.filter(isFailure).length, 0);
    const times = turn.rest.map(entryAt).filter((time): time is number => Boolean(time));
    const startedAt = turn.user?.item.at;
    const worked = startedAt && times.length ? `Trabajó ${formatWorked(Math.max(...times) - startedAt)}` : "Trabajó";
    const fold = (
      <button key={`fold-${turn.key}`} type="button" className="turn-fold" data-turn-fold={turn.key} aria-expanded={isOpen} onClick={() => setToggle("openTurnFolds", turn.key, !isOpen)}>
        <FoldChevron />
        <span>{worked}</span>
        <span className="turn-fold-meta">
          · {toolCount} herramienta{toolCount === 1 ? "" : "s"}
          {errors ? (
            <>
              {" · "}
              <b>{errors} con error</b>
            </>
          ) : null}
        </span>
      </button>
    );
    if (isOpen) {
      return [
        ...head,
        fold,
        <div key={`fold-body-${turn.key}`} className="turn-fold-body">
          {turn.rest.flatMap(renderEntry)}
        </div>,
      ];
    }
    const changes = traces.map((trace) => {
      const files = filesOf(trace);
      return files.length ? <ChangesBar key={`changes-${trace.id}`} trace={trace} files={files} onOpenDiff={context.onOpenDiff} /> : null;
    });
    return [...head, fold, ...changes, ...turn.rest.filter((entry) => entry.type === "item").flatMap(renderEntry)];
  }
};
