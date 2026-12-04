// What changes when the backend runs on Windows itself instead of Linux / WSL: the shell that runs a command, how a
// process and everything it started is stopped, and where a program is on the PATH (Windows adds .cmd / .exe).
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { delimiter, join } from "node:path";

export const IS_WINDOWS = process.platform === "win32";

// Git for Windows' bash, so commands written for bash (the project's scripts, `cd x && pnpm dev`) run the same.
const GIT_BASH = ["ProgramFiles", "ProgramW6432", "LOCALAPPDATA"]
  .map((variable) => process.env[variable])
  .filter(Boolean)
  .flatMap((root) => [join(root, "Git", "bin", "bash.exe"), join(root, "Programs", "Git", "bin", "bash.exe")])
  .find((path) => existsSync(path));
export const gitBash = () => GIT_BASH ?? null;

// The program and arguments that run `command` in a login shell.
export const shellFor = (command) => {
  if (!IS_WINDOWS) return ["bash", ["-lc", command]];
  if (GIT_BASH) return [GIT_BASH, ["-lc", command]];
  return ["powershell.exe", ["-NoProfile", "-Command", command]];
};

// Stops a process started with `detached: true` and what it started: its process group on Linux, its tree on Windows.
export const killTree = (child, signal = "SIGTERM") => {
  if (!child?.pid) return;
  if (IS_WINDOWS) {
    spawn("taskkill.exe", ["/PID", String(child.pid), "/T", ...(signal === "SIGKILL" ? ["/F"] : [])], { stdio: "ignore", windowsHide: true }).on("error", () => {});
    return;
  }
  try {
    process.kill(-child.pid, signal);
  } catch {}
};

const EXTENSIONS = IS_WINDOWS ? ["", ...(process.env.PATHEXT ?? ".COM;.EXE;.BAT;.CMD").toLowerCase().split(";")] : [""];
// Whether `command` is on the PATH (on Windows `code` is `code.cmd`).
export const onPath = (command) =>
  (process.env.PATH ?? "").split(delimiter).some((folder) => folder && EXTENSIONS.some((extension) => existsSync(join(folder, command + extension))));
