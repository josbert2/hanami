import type { Permission, Run } from "@/api/types";
import { ASK_TOOL_NAME, LIVE_STATUS_ORDER, PANEL_STATES } from "../panel-constants";
import type { PanelRow, PanelStatus, RecentRun } from "../panel-types";

const isPanelStatus = (state: string): state is PanelStatus => state in PANEL_STATES;
const modelOf = (run: Run) => ("model" in run && typeof run.model === "string" ? run.model : undefined);

// Live runs first (permission, question, working), then the period's finished ones that aren't live anymore.
export const panelRows = (liveRuns: Run[], permissions: Permission[], recent: RecentRun[], now: number): PanelRow[] => {
  const live = liveRuns.map((run): PanelRow => {
    const permission = permissions.find((candidate) => candidate.runId === run.runId);
    const status: PanelStatus = permission ? (permission.toolName === ASK_TOOL_NAME ? "question" : "approval") : "working";
    const startedAt = run.startedAt ?? now;
    return { runId: run.runId, workspaceId: run.workspaceId, sessionId: run.sessionId, title: run.title, model: modelOf(run), status, permission, isLive: true, startedAt, duration: now - startedAt };
  });
  live.sort((first, second) => (LIVE_STATUS_ORDER[first.status] ?? 0) - (LIVE_STATUS_ORDER[second.status] ?? 0));
  const liveIds = new Set(live.map((row) => row.runId));
  const finished = recent
    .filter((entry) => !liveIds.has(entry.runId))
    .map((entry): PanelRow => ({ ...entry, status: isPanelStatus(entry.state) ? entry.state : "idle", isLive: false, duration: entry.endedAt - entry.startedAt }));
  return [...live, ...finished];
};
