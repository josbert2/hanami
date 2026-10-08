import { create } from "zustand";
import type { Permission, Run } from "@/api/types";

interface RunsState {
  runs: Record<string, Run>;
  /** The Estudio's runs, live and finished: the rest of the app (threads, tabs, sidebar, island) never sees them. */
  studioRuns: Record<string, Run>;
  finishedRuns: Record<string, Run>;
  permissions: Record<string, Permission>;
  hasHello: boolean;
  receiveHello: (runs: Run[], permissions: Permission[] | null) => void;
  receiveRun: (run: Run) => void;
  forgetFinished: (runId: string) => void;
  receivePermission: (permission: Permission) => void;
  resolvePermission: (permissionId: string) => void;
}

const LIVE_STATES = new Set<Run["state"]>(["working", "approval"]);
const STUDIO_SOURCE = "studio";
const isStudioRun = (run: Run) => run.source === STUDIO_SOURCE;
const withoutKey = <Value>(record: Record<string, Value>, key: string) => Object.fromEntries(Object.entries(record).filter(([candidate]) => candidate !== key));

export const useRunsStore = create<RunsState>((set) => ({
  runs: {},
  studioRuns: {},
  finishedRuns: {},
  permissions: {},
  hasHello: false,
  receiveHello: (runs, permissions) =>
    set((current) => ({
      hasHello: true,
      runs: Object.fromEntries(runs.filter((run) => !isStudioRun(run)).map((run) => [run.runId, run])),
      studioRuns: { ...current.studioRuns, ...Object.fromEntries(runs.filter(isStudioRun).map((run) => [run.runId, run])) },
      permissions: permissions ? Object.fromEntries(permissions.map((permission) => [permission.id, permission])) : current.permissions,
    })),
  receiveRun: (run) =>
    set((current) =>
      isStudioRun(run)
        ? { studioRuns: { ...current.studioRuns, [run.runId]: LIVE_STATES.has(run.state) ? run : { ...run, endedAt: current.studioRuns[run.runId]?.endedAt ?? Date.now() } } }
        : LIVE_STATES.has(run.state)
        ? { runs: { ...current.runs, [run.runId]: run } }
        : { runs: withoutKey(current.runs, run.runId), finishedRuns: { ...current.finishedRuns, [run.runId]: run } },
    ),
  forgetFinished: (runId) => set((current) => ({ finishedRuns: withoutKey(current.finishedRuns, runId) })),
  receivePermission: (permission) => set((current) => ({ permissions: { ...current.permissions, [permission.id]: permission } })),
  resolvePermission: (permissionId) => set((current) => ({ permissions: withoutKey(current.permissions, permissionId) })),
}));
