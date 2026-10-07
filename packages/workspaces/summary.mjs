// Resumen del día: what Claude did in each workspace since a moment (start of today, or the last time you looked),
// what was left half-done, what waits on the board, the code that moved and what it cost. One call for the app and
// the new-tab extension, instead of /runs + /pedidos + /history + /usage.
import { execFile } from "node:child_process";
import { promisify } from "node:util";

const run = promisify(execFile);
const startOfToday = () => {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
};
export const summarySince = (value, lastSeen) => {
  if (value === "last-seen") return lastSeen || startOfToday();
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? number : startOfToday();
};

// The run log keeps each run's cost as its session's running total: a run costs its total minus the previous run's
// total in the same session.
export const runCosts = (log) => {
  const lastBySession = new Map();
  const costs = new Map();
  for (const entry of [...log].sort((a, b) => (a.endedAt ?? 0) - (b.endedAt ?? 0))) {
    if (entry.costUsd == null) continue;
    const previous = entry.sessionId ? lastBySession.get(entry.sessionId) : undefined;
    const delta = previous != null && entry.costUsd >= previous ? entry.costUsd - previous : entry.costUsd;
    costs.set(entry.runId, Math.max(0, delta));
    if (entry.sessionId) lastBySession.set(entry.sessionId, entry.costUsd);
  }
  return costs;
};

const commitsSince = async (path, since) => {
  try {
    const { stdout } = await run("git", ["-C", path, "log", `--since=${new Date(since).toISOString()}`, "--format=%h%x1f%an%x1f%at%x1f%s", "-80"], { timeout: 12000 });
    return stdout.split("\n").filter(Boolean).map((line) => {
      const [sha, author, time, subject] = line.split("\x1f");
      return { sha, author, at: Number(time) * 1000, subject };
    });
  } catch {
    return [];
  }
};
const dirtyFiles = async (path) => {
  try {
    const { stdout } = await run("git", ["-C", path, "status", "--porcelain"], { timeout: 8000 });
    return stdout.split("\n").filter(Boolean).map((line) => line.slice(3)).slice(0, 40);
  } catch {
    return null;
  }
};

const shortTitle = (title) => {
  const text = String(title ?? "").replace(/\s+/g, " ").trim();
  return text.length > 90 ? `${text.slice(0, 89)}…` : text || "Sin título";
};

// What to do next, most urgent first: a permission waiting, a run that stopped, pedidos to review, pedidos waiting,
// changes without a commit.
const nextStep = (rows) => {
  const pick = (test, make) => {
    const row = rows.find(test);
    return row ? { workspaceId: row.workspaceId, ...make(row) } : null;
  };
  return (
    pick((row) => row.waiting.length, (row) => ({ kind: "approval", text: `${row.name} espera tu permiso` })) ??
    pick((row) => row.stopped.length, (row) => ({ kind: "stopped", text: `Retomar «${row.stopped[0].title}» en ${row.name}` })) ??
    pick((row) => row.pedidos.revisar.length, (row) => ({ kind: "review", text: `Revisar ${row.pedidos.revisar.length === 1 ? "1 pedido" : `${row.pedidos.revisar.length} pedidos`} en ${row.name}` })) ??
    pick((row) => row.pedidos.pendiente.length, (row) => ({ kind: "pending", text: `${row.pedidos.pendiente.length === 1 ? "Hay 1 pedido" : `Hay ${row.pedidos.pendiente.length} pedidos`} esperando en ${row.name}` })) ??
    pick((row) => row.git?.dirty?.length, (row) => ({ kind: "commit", text: `${row.name} tiene ${row.git.dirty.length} archivos sin commit` }))
  );
};

export const buildSummary = async ({ since, workspaces, runLog, liveRuns, pendingPermissions, listPedidos }) => {
  const costs = runCosts(runLog);
  const rows = await Promise.all(
    workspaces.map(async (workspace) => {
      const done = runLog.filter((entry) => entry.workspaceId === workspace.id && (entry.endedAt ?? 0) >= since);
      const live = liveRuns.filter((entry) => entry.workspaceId === workspace.id);
      const pedidos = (() => {
        try {
          return listPedidos(workspace.id);
        } catch {
          return [];
        }
      })();
      const byState = (state) => pedidos.filter((pedido) => pedido.state === state).map((pedido) => ({ id: pedido.id, number: pedido.number, title: pedido.title, updatedAt: pedido.updatedAt }));
      const [commits, dirty] = await Promise.all([commitsSince(workspace.path, since), dirtyFiles(workspace.path)]);
      const finished = done.filter((entry) => entry.state === "finished");
      return {
        workspaceId: workspace.id,
        name: workspace.name,
        color: workspace.color,
        runs: finished.map((entry) => ({ runId: entry.runId, sessionId: entry.sessionId, title: shortTitle(entry.title), endedAt: entry.endedAt, files: entry.files ?? 0, add: entry.add ?? 0, del: entry.del ?? 0, costUsd: costs.get(entry.runId) ?? null })),
        stopped: done.filter((entry) => entry.state !== "finished").map((entry) => ({ runId: entry.runId, sessionId: entry.sessionId, title: shortTitle(entry.title), endedAt: entry.endedAt, state: entry.state, error: entry.errorText ?? null })),
        live: live.map((entry) => ({ runId: entry.runId, sessionId: entry.sessionId, title: shortTitle(entry.title), state: entry.state })),
        waiting: pendingPermissions.filter((permission) => permission.workspaceId === workspace.id),
        pedidos: { pendiente: byState("pendiente"), trabajando: byState("trabajando"), revisar: byState("revisar"), listoHoy: pedidos.filter((pedido) => pedido.state === "listo" && (pedido.updatedAt ?? 0) >= since).length },
        git: dirty === null ? null : { commits, dirty },
        costUsd: finished.reduce((total, entry) => total + (costs.get(entry.runId) ?? 0), 0),
      };
    }),
  );
  const active = rows.filter((row) => row.runs.length || row.stopped.length || row.live.length || row.waiting.length || row.git?.commits.length || row.pedidos.pendiente.length || row.pedidos.revisar.length || row.pedidos.trabajando.length || row.git?.dirty?.length);
  const sum = (pick) => rows.reduce((total, row) => total + pick(row), 0);
  return {
    since,
    generatedAt: Date.now(),
    totals: {
      runs: sum((row) => row.runs.length),
      stopped: sum((row) => row.stopped.length),
      live: sum((row) => row.live.length),
      waiting: sum((row) => row.waiting.length),
      commits: sum((row) => row.git?.commits.length ?? 0),
      dirty: sum((row) => row.git?.dirty.length ?? 0),
      pedidosPendientes: sum((row) => row.pedidos.pendiente.length),
      pedidosRevisar: sum((row) => row.pedidos.revisar.length),
      costUsd: sum((row) => row.costUsd),
    },
    next: nextStep(active),
    workspaces: active.sort((a, b) => (b.waiting.length - a.waiting.length) || (b.live.length - a.live.length) || (b.runs.length - a.runs.length)),
  };
};
