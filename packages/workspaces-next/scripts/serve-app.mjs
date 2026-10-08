// Workspaces Next at full speed on 5180: the production build (React without its dev checks, one bundle instead of
// ~900 modules) served by `vite preview`, rebuilt in ~2 s on every change. Reload the page to see it; for hot reload
// while working on the UI use `pnpm dev:hmr` (5181).
import { spawn, spawnSync } from "node:child_process";

const VITE_PLUS = new URL("../../../node_modules/.bin/vp", import.meta.url).pathname;
const PACKAGE_DIRECTORY = new URL("..", import.meta.url).pathname;

const runVitePlus = (args) => spawn(VITE_PLUS, args, { cwd: PACKAGE_DIRECTORY, stdio: "inherit" });

const firstBuild = spawnSync(VITE_PLUS, ["build", "--emptyOutDir"], { cwd: PACKAGE_DIRECTORY, stdio: "inherit" });
if (firstBuild.status !== 0) process.exit(firstBuild.status ?? 1);

// Never emptied while watching: the page being served would lose its files halfway through a rebuild.
const children = [runVitePlus(["build", "--watch", "--emptyOutDir", "false"]), runVitePlus(["preview"])];

const stopAll = () => {
  for (const child of children) child.kill("SIGTERM");
  process.exit(0);
};
process.on("SIGINT", stopAll);
process.on("SIGTERM", stopAll);
for (const child of children) child.on("exit", (code) => code && stopAll());
