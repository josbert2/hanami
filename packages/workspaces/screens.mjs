// Ajustes → Luces Govee → Pantallas: the external monitors' brightness over DDC/CI, through screens.py on Windows.
// The process is started on the first use and kept: finding the monitors takes Windows ~25 s, setting one is instant.
import { spawn } from "node:child_process";
import { copyFileSync } from "node:fs";
import { join } from "node:path";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";
import { findWindowsSoundDirectory } from "./govee.mjs";

const SCREENS_SCRIPT = fileURLToPath(new URL("./screens.py", import.meta.url));
const COMMAND_TIMEOUT_MS = 60000;

let helper = null;
let state = "off";
let screens = [];
let lastError = null;
let commandSequence = 0;
const pending = new Map();

const startHelper = () => {
  if (helper) return;
  const target = findWindowsSoundDirectory();
  if (!target) {
    state = "error";
    lastError = "Falta preparar Python en Windows (ver GOVEE.md)";
    return;
  }
  copyFileSync(SCREENS_SCRIPT, join(target.directory, "screens.py"));
  state = "starting";
  lastError = null;
  helper = spawn(join(target.directory, "venv", "Scripts", "python.exe"), ["-u", `${target.windowsDirectory}\\screens.py`], { stdio: ["pipe", "pipe", "pipe"] });
  let errorText = "";
  helper.stderr.on("data", (chunk) => (errorText = `${errorText}${chunk}`.slice(-600)));
  createInterface({ input: helper.stdout }).on("line", (line) => {
    let message;
    try {
      message = JSON.parse(line);
    } catch {
      return;
    }
    if (Array.isArray(message.screens)) screens = message.screens;
    if (message.ready) state = "ready";
    const waiting = pending.get(message.id);
    if (!waiting) return;
    pending.delete(message.id);
    if (message.error) waiting.reject(new Error(message.error));
    else waiting.resolve(screens);
  });
  helper.on("exit", () => {
    helper = null;
    state = "error";
    lastError = errorText.trim().split("\n").at(-1) || "El proceso de las pantallas se cerró";
    for (const waiting of pending.values()) waiting.reject(new Error(lastError));
    pending.clear();
  });
};

const sendCommand = (command) => {
  startHelper();
  if (!helper) return Promise.reject(new Error(lastError));
  commandSequence += 1;
  const id = commandSequence;
  return new Promise((resolveCommand, rejectCommand) => {
    const timer = setTimeout(() => {
      pending.delete(id);
      rejectCommand(new Error("Las pantallas no respondieron"));
    }, COMMAND_TIMEOUT_MS);
    pending.set(id, {
      resolve: (value) => (clearTimeout(timer), resolveCommand(value)),
      reject: (error) => (clearTimeout(timer), rejectCommand(error)),
    });
    helper.stdin.write(`${JSON.stringify({ ...command, id })}\n`);
  });
};

/** What Ajustes shows; the first call starts looking for the monitors. */
export const screensStatus = () => {
  if (state === "off") startHelper();
  return { state, screens, error: lastError };
};

/** indexes: which monitors (all when missing); value: 0–100. */
export const setScreensBrightness = (value, indexes = screens.map((screen) => screen.index)) => {
  const brightness = Number(value);
  if (!Number.isInteger(brightness) || brightness < 0 || brightness > 100) return Promise.reject(new Error("Brillo inválido"));
  return sendCommand({ cmd: "set", indexes, value: brightness });
};

export const refreshScreens = () => sendCommand({ cmd: "refresh" });
