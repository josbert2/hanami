import { useQuery } from "@tanstack/react-query";
import { useMemo, useRef } from "react";
import { useShallow } from "zustand/react/shallow";
import { workspacesQuery } from "@/api/queries";
import { useCurrentWorkspaceId } from "@/hooks/use-current-workspace";
import { useRunsStore } from "@/live/runs-store";
import { useLiveEvent } from "@/live/use-live-event";
import { readStoredText } from "@/utils/read-stored-text";
import { BoardCompose } from "./board-compose";
import { BoardColumnView } from "./board-column";
import { BOARD_COLUMNS, BOARD_RELOAD_DEBOUNCE_MS } from "./board-constants";
import { BoardHeader } from "./board-header";
import { boardQuery } from "./board-queries";
import { useBoardStore } from "./board-store";
import type { BoardSwitches } from "./board-types";
import { useBoardActions } from "./use-board-actions";
import { useBoardDrag } from "./use-board-drag";
import { buildColumns } from "./utils/build-columns";

const NO_STACKS: never[] = [];

// Board: a workspace's pedidos by stage. Pending → Working sends a card to Claude; To review → Done marks it
// reviewed. Cards drag between columns, and each has its own button for the same move.
export const BoardView = () => {
  const workspaceId = useCurrentWorkspaceId() ?? readStoredText("lens-ws-current");
  const workspace = useQuery({ ...workspacesQuery, select: (workspaces) => workspaces.find((candidate) => candidate.id === workspaceId) ?? null }).data ?? null;
  const board = useQuery({ ...boardQuery(workspace?.id ?? ""), enabled: Boolean(workspace) });
  const override = useBoardStore(useShallow((store) => (workspace ? store.switchOverrides[workspace.id] : undefined)));
  const openStackIds = useBoardStore((store) => store.openStackIds);
  const workingRuns = useRunsStore((store) => Object.values(store.runs).filter((run) => run.workspaceId === workspace?.id).length);
  const stacks = board.data?.board?.stacks ?? NO_STACKS;
  const actions = useBoardActions(workspace?.id ?? null, stacks);
  const drag = useBoardDrag({ onMove: (dragged, to) => actions.moveCard(dragged, to), onStack: actions.stackCards });
  const reloadTimerRef = useRef(0);

  const scheduleReload = () => {
    window.clearTimeout(reloadTimerRef.current);
    reloadTimerRef.current = window.setTimeout(() => void actions.reload(), BOARD_RELOAD_DEBOUNCE_MS);
  };
  useLiveEvent("pedidos", (event) => {
    if (workspace && event.workspaceId === workspace.id) scheduleReload();
  });
  useLiveEvent("run", scheduleReload);

  const savedAuto = workspace && "boardAuto" in workspace ? workspace.boardAuto : undefined;
  const savedQueue = workspace && "boardQueue" in workspace ? workspace.boardQueue : undefined;
  const isAuto = (override?.boardAuto ?? savedAuto) !== false;
  const isQueue = (override?.boardQueue ?? savedQueue) === true;
  const switches = useMemo<BoardSwitches>(() => ({ isAuto, isQueue }), [isAuto, isQueue]);
  const isWorkspaceWorking = workingRuns > 0;
  const columns = board.data ? buildColumns(board.data.pedidos, board.data.board, switches) : null;

  return (
    <section className="board" id="board">
      <BoardHeader workspace={workspace} switches={switches} isWorkspaceWorking={isWorkspaceWorking} hasLoaded={Boolean(board.data)} onRefresh={() => void actions.reload()} />
      <BoardCompose workspaceId={workspace?.id ?? null} isAuto={switches.isAuto} onCreated={actions.reload} />
      <div className="board-columns" id="board-columns" {...drag.containerHandlers}>
        {!workspace ? (
          <p className="gh-none">Elige un workspace en la barra para ver sus pedidos.</p>
        ) : columns ? (
          BOARD_COLUMNS.map((column) => (
            <BoardColumnView
              key={column.id}
              column={column}
              cards={columns[column.id]}
              stacks={stacks}
              openStackIds={openStackIds}
              switches={switches}
              isWorkspaceWorking={isWorkspaceWorking}
              effects={actions.effects}
              isOver={drag.overColumn === column.id}
              draggingKey={drag.draggingKey}
              stackTargetKey={drag.stackTargetKey}
              onCardAction={actions.onCardAction}
              onStackAction={actions.onStackAction}
              onCardDragStart={drag.onCardDragStart}
            />
          ))
        ) : null}
      </div>
    </section>
  );
};
