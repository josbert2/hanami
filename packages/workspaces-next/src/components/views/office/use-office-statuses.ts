import { useEffect, useMemo } from "react";
import { useShallow } from "zustand/react/shallow";
import { useRunsStore } from "@/live/runs-store";
import { ERROR_COLOR, OCIO_COLOR, STATUS_COLORS } from "./office-constants";
import { useOfficeStore } from "./office-store";
import type { OfficeStatus, OfficeWorkspace, WorkspaceStatus } from "./office-types";
import { workspaceStatus } from "./utils/workspace-status";

const feedLine = (status: OfficeStatus, info: WorkspaceStatus) => {
  if (status === "working") return { text: " se puso a trabajar", color: STATUS_COLORS.working };
  if (status === "approval" || status === "question")
    return { text: ` fue a tu lugar: ${info.text}`, color: STATUS_COLORS.approval };
  if (status === "finished") return { text: " terminó", color: STATUS_COLORS.finished };
  if (status === "error") return { text: " se trabó con un error", color: ERROR_COLOR };
  return { text: " se fue al sofá", color: OCIO_COLOR };
};

// Every workspace's status, recomputed on each tick (finished runs fade back to idle after two minutes). A change
// goes to the feed ("erp se puso a trabajar").
export const useOfficeStatuses = (workspaces: OfficeWorkspace[], now: number) => {
  const { runs, finishedRuns, permissions } = useRunsStore(
    useShallow((state) => ({
      runs: state.runs,
      finishedRuns: state.finishedRuns,
      permissions: state.permissions,
    })),
  );
  const statuses = useMemo(() => {
    const liveRuns = Object.values(runs);
    const endedRuns = Object.values(finishedRuns);
    const waiting = Object.values(permissions);
    return new Map(
      workspaces.map((workspace) => [
        workspace.id,
        workspaceStatus(workspace.id, liveRuns, endedRuns, waiting, now),
      ]),
    );
  }, [workspaces, runs, finishedRuns, permissions, now]);

  useEffect(() => {
    const { lastStatus, pushFeed, rememberStatuses } = useOfficeStore.getState();
    const next: Record<string, OfficeStatus> = {};
    for (const workspace of workspaces) {
      const info = statuses.get(workspace.id);
      if (!info) continue;
      const previous = lastStatus[workspace.id];
      if (previous && previous !== info.status)
        pushFeed({ workspaceName: workspace.name, ...feedLine(info.status, info) });
      next[workspace.id] = info.status;
    }
    rememberStatuses(next);
  }, [statuses, workspaces]);

  return statuses;
};
