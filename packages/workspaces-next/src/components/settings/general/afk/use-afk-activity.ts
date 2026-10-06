import { useQuery } from "@tanstack/react-query";
import { useShallow } from "zustand/react/shallow";
import { workspacesQuery } from "@/api/queries";
import type { Run } from "@/api/types";
import { useRunsStore } from "@/live/runs-store";
import { AFK_ACTIVITY_LIMIT, AFK_ERROR_COLOR, AFK_FINISHED_COLOR, AFK_WAITING_COLOR, AFK_WORKING_COLOR } from "./afk-constants";
import type { AfkActivityItem } from "./afk-screen";
import { afkClock } from "./utils/afk-clock";

const endedAtOf = (run: Run) => ("endedAt" in run && typeof run.endedAt === "number" ? run.endedAt : 0);

// What kept going while you were away: live runs, the ones that ended and anything waiting for you.
export const useAfkActivity = (since: number): AfkActivityItem[] => {
  const workspaces = useQuery(workspacesQuery);
  const { runs, finishedRuns, permissionCount } = useRunsStore(useShallow((state) => ({ runs: state.runs, finishedRuns: state.finishedRuns, permissionCount: Object.keys(state.permissions).length })));
  const nameOf = (workspaceId: string) => workspaces.data?.find((workspace) => workspace.id === workspaceId)?.name || "Sesión";
  const items: AfkActivityItem[] = Object.values(runs).map((run) => ({ color: AFK_WORKING_COLOR, text: `${nameOf(run.workspaceId)} · trabajando` }));
  if (permissionCount) items.push({ color: AFK_WAITING_COLOR, text: `${permissionCount === 1 ? "Una sesión pide" : `${permissionCount} sesiones piden`} tu respuesta` });
  for (const run of Object.values(finishedRuns)) {
    if (endedAtOf(run) < since) continue;
    const isError = run.state === "error";
    items.push({ color: isError ? AFK_ERROR_COLOR : AFK_FINISHED_COLOR, text: `${nameOf(run.workspaceId)} · ${isError ? "se detuvo" : "terminó"}`, at: afkClock(endedAtOf(run)) });
  }
  return items.slice(0, AFK_ACTIVITY_LIMIT);
};
