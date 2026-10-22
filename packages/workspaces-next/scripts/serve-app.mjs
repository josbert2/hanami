// Workspaces Next at full speed on 5180: the production build (React without its dev checks, one bundle instead of
// ~900 modules) served by `vite preview`, rebuilt in ~2 s on every change. Reload the page to see it; for hot reload
// while working on the UI use `pnpm dev:hmr` (5181).
// Ajustes → General → Aplicación → "Recompilar la interfaz" off (rebuildUi: false in workspaces-settings.json): only
// the preview runs, serving the last build, and the watch starts again when it's turned back on.
import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const VITE_PLUS = new URL("../../../node_modules/.bin/vp", import.meta.url).pathname;
const PACKAGE_DIRECTORY = new URL("..", import.meta.url).pathname;
const SOURCE_DIRECTORY = new URL("../src", import.meta.url).pathname;
const BUILT_INDEX = new URL("../dist/index.html", import.meta.url).pathname;
const SETTINGS_FILE = path.join(os.homedir(), ".config", "react-scan-lens", "workspaces-settings.json");
// The watch has hung without a word more than once: a change that isn't built within this long restarts it.
const WATCHDOG_MS = 20_000;
const WATCHDOG_TICK_MS = 2_000;
const SETTINGS_POLL_MS = 2_000;

const runVitePlus = (args) => spawn(VITE_PLUS, args, { cwd: PACKAGE_DIRECTORY, stdio: "inherit" });

const isRebuildOn = () => {
  try {
    return JSON.parse(fs.readFileSync(SETTINGS_FILE, "utf8")).rebuildUi !== false;
  } catch {
    return true;
  }
};

// With rebuilding off and a build already there, start serving it right away instead of building again.
if (isRebuildOn() || !fs.existsSync(BUILT_INDEX)) {
  const firstBuild = spawnSync(VITE_PLUS, ["build", "--emptyOutDir"], { cwd: PACKAGE_DIRECTORY, stdio: "inherit" });
  if (firstBuild.status !== 0) process.exit(firstBuild.status ?? 1);
}

let watch = null;
let changedAt = 0;
const preview = runVitePlus(["preview"]);

const stopAll = () => {
  for (const child of [watch, preview]) child?.kill("SIGTERM");
  process.exit(0);
};
const stopOnCrash = (code) => code && stopAll();

// Never emptied while watching: the page being served would lose its files halfway through a rebuild.
const startWatch = () => {
  watch = runVitePlus(["build", "--watch", "--emptyOutDir", "false"]);
  watch.on("exit", stopOnCrash);
};
const stopWatch = () => {
  if (!watch) return;
  watch.off("exit", stopOnCrash);
  watch.kill("SIGTERM");
  watch = null;
  changedAt = 0;
};

process.on("SIGINT", stopAll);
process.on("SIGTERM", stopAll);
preview.on("exit", stopOnCrash);
if (isRebuildOn()) startWatch();

setInterval(() => {
  const isOn = isRebuildOn();
  if (isOn && !watch) {
    console.log("[serve-app] rebuilding turned on: watching src again");
    startWatch();
  } else if (!isOn && watch) {
    console.log("[serve-app] rebuilding turned off: serving the last build");
    stopWatch();
  }
}, SETTINGS_POLL_MS);

fs.watch(SOURCE_DIRECTORY, { recursive: true }, () => {
  if (watch) changedAt ||= Date.now();
});
setInterval(() => {
  if (!changedAt || !watch) return;
  const builtAt = fs.statSync(BUILT_INDEX, { throwIfNoEntry: false })?.mtimeMs ?? 0;
  if (builtAt >= changedAt) {
    changedAt = 0;
    return;
  }
  if (Date.now() - changedAt < WATCHDOG_MS) return;
  console.warn(`[serve-app] the watch didn't rebuild a change in ${WATCHDOG_MS / 1000} s: restarting it`);
  stopWatch();
  startWatch();
}, WATCHDOG_TICK_MS);
