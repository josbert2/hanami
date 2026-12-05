// Aviso de actualización (mockup manual-20261118-1000-aviso-actualizacion A): working from several PCs, the repo
// Workspaces runs from gets commits elsewhere. This checks the remote (at most every few minutes), says what's new and
// what updating will do, and updates in steps: bring the commits down, install if the lockfile changed, build the
// interface, and restart the server when its own files changed.
import { execFile, spawn } from "node:child_process";
import { closeSync, openSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

const run = promisify(execFile);
const SERVER_DIRECTORY = dirname(fileURLToPath(import.meta.url));
const REPO_DIRECTORY = join(SERVER_DIRECTORY, "..", "..");
const UI_DIRECTORY = join(REPO_DIRECTORY, "packages", "workspaces-next");
const VITE_PLUS = join(REPO_DIRECTORY, "node_modules", ".bin", "vp");
const BACKEND_LOG = join(tmpdir(), "workspaces-desktop-backend.log");
const FETCH_EVERY_MS = 4 * 60_000;
const COMMITS_SHOWN = 30;
const STEP_TIMEOUT_MS = 5 * 60_000;
const RESTART_DELAY_MS = 600;

const git = async (args, timeout = 60_000) => (await run("git", args, { cwd: REPO_DIRECTORY, timeout, maxBuffer: 10 * 1024 * 1024 })).stdout.trim();
const lines = (text) => text.split("\n").filter(Boolean);

const isServerFile = (path) => /^packages\/workspaces\/[^/]+\.(mjs|js|json)$/.test(path) && path !== "packages/workspaces/README.md";
const isDependencyFile = (path) => /(^|\/)(package\.json|pnpm-lock\.yaml|pnpm-workspace\.yaml)$/.test(path);
const isUiFile = (path) => path.startsWith("packages/workspaces-next/") || path.startsWith("packages/workspaces/ui/");

let fetchedAt = 0;
// The update in progress (or the last one): what the toast shows while it runs and once it ends.
let progress = { state: "idle", steps: [], error: "", conflicts: [] };

// Actualización simulada, para ver el aviso de punta a punta sin tocar git ni reiniciar: finge que llegaron tus
// últimos 3 commits y, al actualizar, recorre los 4 pasos con pausas.
const SIMULATED_STEP_MS = 1800;
const SIMULATED_RESTART_MS = 3000;
let simulation = null;

export const startAppUpdateSimulation = async () => {
  if (progress.state === "running" || progress.state === "restarting") return appUpdateStatus();
  const log = await git(["log", "-3", "--format=%h%x09%ct%x09%an%x09%s"]);
  simulation = {
    head: await git(["rev-parse", "--short", "HEAD~3"]),
    remoteHead: `simulada-${Date.now()}`,
    commits: lines(log).map((line) => {
      const [sha, at, author, subject] = line.split("\t");
      return { sha, at: Number(at) * 1000, author, subject };
    }),
  };
  progress = { state: "idle", steps: [], error: "", conflicts: [] };
  return appUpdateStatus();
};

const simulatedStatus = () => ({
  behind: simulation.commits.length,
  head: simulation.head,
  remoteHead: simulation.remoteHead,
  upstream: "origin/main",
  commits: simulation.commits,
  changes: { ui: true, server: true, dependencies: false },
  conflicts: [],
  progress,
  simulated: true,
});

const runSimulation = (onChange) => {
  const behind = simulation.commits.length;
  const steps = [
    { id: "pull", label: `Bajando ${behind} cambio${behind === 1 ? "" : "s"}`, state: "pending" },
    { id: "install", label: "Dependencias al día", state: "done" },
    { id: "build", label: "Compilando la interfaz", state: "pending" },
    { id: "restart", label: "Reiniciando el servidor", state: "pending" },
  ];
  progress = { state: "running", steps, error: "", conflicts: [], applied: behind, from: simulation.head };
  onChange();
  const wait = (ms) => new Promise((resolvePromise) => setTimeout(resolvePromise, ms));
  const mark = (id, state, extra = {}) => {
    progress = { ...progress, ...extra, steps: progress.steps.map((step) => (step.id === id ? { ...step, state } : step)) };
    onChange();
  };
  void (async () => {
    for (const id of ["pull", "build"]) {
      mark(id, "running");
      await wait(SIMULATED_STEP_MS);
      mark(id, "done");
    }
    const head = await git(["rev-parse", "--short", "HEAD"]);
    mark("restart", "running", { state: "restarting", head });
    await wait(SIMULATED_RESTART_MS);
    simulation = null;
    progress = { ...progress, state: "done", head, steps: progress.steps.map((step) => ({ ...step, state: "done" })) };
    onChange();
  })();
  return progress;
};

export const appUpdateStatus = async ({ force = false } = {}) => {
  if (simulation) return simulatedStatus();
  if (force || Date.now() - fetchedAt > FETCH_EVERY_MS) {
    fetchedAt = Date.now();
    try {
      await git(["fetch", "--quiet"]);
    } catch {}
  }
  let upstream = "";
  try {
    upstream = await git(["rev-parse", "--abbrev-ref", "--symbolic-full-name", "@{u}"]);
  } catch {
    return { behind: 0, commits: [], head: "", remoteHead: "", upstream: "", changes: { ui: false, server: false, dependencies: false }, conflicts: [], progress };
  }
  const [head, remoteHead, behindText] = await Promise.all([git(["rev-parse", "--short", "HEAD"]), git(["rev-parse", "--short", upstream]), git(["rev-list", "--count", `HEAD..${upstream}`])]);
  const behind = Number(behindText) || 0;
  if (!behind) return { behind, commits: [], head, remoteHead, upstream, changes: { ui: false, server: false, dependencies: false }, conflicts: [], progress };
  const [log, changed, dirty] = await Promise.all([
    git(["log", `-${COMMITS_SHOWN}`, "--format=%h%x09%ct%x09%an%x09%s", `HEAD..${upstream}`]),
    git(["diff", "--name-only", `HEAD...${upstream}`]),
    git(["status", "--porcelain"]),
  ]);
  const changedFiles = lines(changed);
  const dirtyFiles = lines(dirty).map((line) => line.slice(3).replace(/^.* -> /, ""));
  return {
    behind,
    head,
    remoteHead,
    upstream,
    commits: lines(log).map((line) => {
      const [sha, at, author, subject] = line.split("\t");
      return { sha, at: Number(at) * 1000, author, subject };
    }),
    changes: { ui: changedFiles.some(isUiFile), server: changedFiles.some(isServerFile), dependencies: changedFiles.some(isDependencyFile) },
    // Files you changed here that the new commits change too: the pull might not apply cleanly.
    conflicts: dirtyFiles.filter((path) => changedFiles.includes(path)),
    progress,
  };
};

const runStep = (command, args, cwd) =>
  new Promise((resolvePromise, reject) => {
    const child = spawn(command, args, { cwd, stdio: ["ignore", "pipe", "pipe"] });
    let output = "";
    const keep = (chunk) => {
      output = `${output}${chunk}`.slice(-4000);
    };
    child.stdout.on("data", keep);
    child.stderr.on("data", keep);
    const timer = setTimeout(() => child.kill(), STEP_TIMEOUT_MS);
    child.on("error", (error) => {
      clearTimeout(timer);
      reject(error);
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      if (code === 0) resolvePromise(output);
      else reject(new Error(output.trim().split("\n").slice(-3).join("\n") || `Salió con código ${code}`));
    });
  });

// The server restarts itself: a detached copy starts once this one has let go of the port, then this one exits.
const restartServer = () => {
  const log = openSync(BACKEND_LOG, "a");
  const child = spawn("sh", ["-c", `sleep 1; exec "${process.execPath}" server.mjs`], { cwd: SERVER_DIRECTORY, detached: true, stdio: ["ignore", log, log], env: process.env });
  child.unref();
  closeSync(log);
  setTimeout(() => process.exit(0), RESTART_DELAY_MS);
};

export const startAppUpdate = async (onChange = () => {}) => {
  if (progress.state === "running" || progress.state === "restarting") return progress;
  if (simulation) return runSimulation(onChange);
  const status = await appUpdateStatus({ force: true });
  if (!status.behind) {
    progress = { state: "done", steps: [], error: "", conflicts: [], head: status.head, applied: 0 };
    return progress;
  }
  const steps = [
    { id: "pull", label: `Bajando ${status.behind} cambio${status.behind === 1 ? "" : "s"}`, state: "pending" },
    { id: "install", label: status.changes.dependencies ? "Instalando dependencias" : "Dependencias al día", state: status.changes.dependencies ? "pending" : "done" },
    { id: "build", label: "Compilando la interfaz", state: status.changes.ui || status.changes.dependencies ? "pending" : "done" },
    { id: "restart", label: "Reiniciando el servidor", state: status.changes.server || status.changes.dependencies ? "pending" : "done" },
  ];
  progress = { state: "running", steps, error: "", conflicts: [], applied: status.behind, from: status.head };
  onChange();
  const mark = (id, state) => {
    progress = { ...progress, steps: progress.steps.map((step) => (step.id === id ? { ...step, state } : step)) };
    onChange();
  };
  void (async () => {
    let current = "pull";
    try {
      mark("pull", "running");
      await runStep("git", ["pull", "--rebase", "--autostash"], REPO_DIRECTORY);
      mark("pull", "done");
      if (steps[1].state === "pending") {
        current = "install";
        mark("install", "running");
        await runStep("pnpm", ["install", "--frozen-lockfile"], REPO_DIRECTORY);
        mark("install", "done");
      }
      if (steps[2].state === "pending") {
        current = "build";
        mark("build", "running");
        await runStep(VITE_PLUS, ["build", "--emptyOutDir", "false"], UI_DIRECTORY);
        mark("build", "done");
      }
      const head = await git(["rev-parse", "--short", "HEAD"]);
      if (steps[3].state === "pending") {
        mark("restart", "running");
        progress = { ...progress, state: "restarting", head };
        onChange();
        restartServer();
        return;
      }
      progress = { ...progress, state: "done", head };
      onChange();
    } catch (error) {
      // A pull that couldn't apply leaves the repo mid-rebase: back to how it was, with your changes intact.
      if (current === "pull") await git(["rebase", "--abort"]).catch(() => {});
      const conflicts = current === "pull" ? (await appUpdateStatus().catch(() => ({ conflicts: [] }))).conflicts : [];
      progress = { ...progress, state: "error", error: String(error.message ?? error), failedStep: current, conflicts, steps: progress.steps.map((step) => (step.state === "running" ? { ...step, state: "error" } : step)) };
      onChange();
    }
  })();
  return progress;
};

// After the user saw how it ended: the toast stops showing the last result.
export const clearAppUpdate = () => {
  if (progress.state !== "running" && progress.state !== "restarting") progress = { state: "idle", steps: [], error: "", conflicts: [] };
  return progress;
};
