// Workspaces Next at full speed on 5180: the production build (React without its dev checks, one bundle instead of
// ~900 modules) served by `vite preview`, rebuilt in ~2 s on every change. Reload the page to see it; for hot reload
// while working on the UI use `pnpm dev:hmr` (5181).
import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";

const VITE_PLUS = new URL("../../../node_modules/.bin/vp", import.meta.url).pathname;
const PACKAGE_DIRECTORY = new URL("..", import.meta.url).pathname;
const SOURCE_DIRECTORY = new URL("../src", import.meta.url).pathname;
const BUILT_INDEX = new URL("../dist/index.html", import.meta.url).pathname;
// The watch has hung without a word more than once: a change that isn't built within this long restarts it.
const WATCHDOG_MS = 20_000;
const WATCHDOG_TICK_MS = 2_000;

const runVitePlus = (args) => spawn(VITE_PLUS, args, { cwd: PACKAGE_DIRECTORY, stdio: "inherit" });

const firstBuild = spawnSync(VITE_PLUS, ["build", "--emptyOutDir"], { cwd: PACKAGE_DIRECTORY, stdio: "inherit" });
if (firstBuild.status !== 0) process.exit(firstBuild.status ?? 1);

// Never emptied while watching: the page being served would lose its files halfway through a rebuild.
const startWatch = () => runVitePlus(["build", "--watch", "--emptyOutDir", "false"]);
let watch = startWatch();
const preview = runVitePlus(["preview"]);

const stopAll = () => {
  for (const child of [watch, preview]) child.kill("SIGTERM");
  process.exit(0);
};
process.on("SIGINT", stopAll);
process.on("SIGTERM", stopAll);
const stopOnCrash = (code) => code && stopAll();
watch.on("exit", stopOnCrash);
preview.on("exit", stopOnCrash);

let changedAt = 0;
fs.watch(SOURCE_DIRECTORY, { recursive: true }, () => {
  changedAt ||= Date.now();
});
setInterval(() => {
  if (!changedAt) return;
  const builtAt = fs.statSync(BUILT_INDEX, { throwIfNoEntry: false })?.mtimeMs ?? 0;
  if (builtAt >= changedAt) {
    changedAt = 0;
    return;
  }
  if (Date.now() - changedAt < WATCHDOG_MS) return;
  console.warn(`[serve-app] the watch didn't rebuild a change in ${WATCHDOG_MS / 1000} s: restarting it`);
  changedAt = 0;
  watch.off("exit", stopOnCrash);
  watch.kill("SIGTERM");
  watch = startWatch();
  watch.on("exit", stopOnCrash);
}, WATCHDOG_TICK_MS);
