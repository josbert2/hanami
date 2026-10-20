// Two long-lived workers for transcripts (history-worker.mjs): "tail" answers what the thread shows (the last
// messages, read from the end of the .jsonl) and "full" reads whole transcripts ("Cargar anteriores") and, in the
// background, the exact count of older messages, so a slow full read never sits in front of a quick one. If a worker
// can't run, the read falls back to the main thread so history never stops loading.
import { getSessionMessages } from "@anthropic-ai/claude-agent-sdk";
import { statSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { Worker } from "node:worker_threads";

const COUNT_REFRESH_MS = 30_000;
const COUNTS_KEPT = 30;
const workers = new Map();
const pending = new Map();
let nextId = 0;
// sessionId → { at, index: Map<uuid, [position, promptsBefore]> } from the last full read.
const counts = new Map();
const countsRunning = new Set();

const startWorker = (mode) => {
  const worker = new Worker(new URL("./history-worker.mjs", import.meta.url), { workerData: { mode } });
  worker.unref();
  worker.on("message", ({ id, error, ...result }) => {
    const request = pending.get(id);
    if (!request) return;
    pending.delete(id);
    if (error) request.reject(new Error(error));
    else request.resolve(result);
  });
  const drop = (error) => {
    workers.delete(mode);
    for (const [id, request] of pending) {
      if (request.mode !== mode) continue;
      pending.delete(id);
      request.reject(error);
    }
  };
  worker.on("error", (error) => {
    console.error(`[historial] el worker ${mode} falló:`, error.message);
    drop(error);
  });
  worker.on("exit", () => drop(new Error(`El worker ${mode} del historial se cerró`)));
  workers.set(mode, worker);
  return worker;
};

const ask = (mode, payload) =>
  new Promise((resolve, reject) => {
    let worker;
    try {
      worker = workers.get(mode) ?? startWorker(mode);
    } catch (error) {
      return reject(error);
    }
    nextId += 1;
    pending.set(nextId, { mode, resolve, reject });
    worker.postMessage({ id: nextId, ...payload });
  });

const readOnMainThread = async (sessionId, dir, limit) => {
  const all = await getSessionMessages(sessionId, { dir });
  if (limit === null) return { messages: all, hidden: 0, olderCount: 0 };
  const hidden = Math.max(0, all.length - limit);
  return { messages: hidden ? all.slice(hidden) : all, hidden, olderCount: all.slice(0, hidden).filter((message) => message.type === "user" && !message.parent_tool_use_id).length };
};

// Refreshes the exact positions in the background (at most every COUNT_REFRESH_MS per session).
const refreshCounts = (sessionId, dir) => {
  const known = counts.get(sessionId);
  if (countsRunning.has(sessionId) || (known && Date.now() - known.at < COUNT_REFRESH_MS)) return;
  countsRunning.add(sessionId);
  ask("full", { sessionId, dir, limit: 0 })
    .then(({ index }) => {
      counts.delete(sessionId);
      counts.set(sessionId, { at: Date.now(), index: new Map(index.map(([uuid, before], position) => [uuid, [position, before]])) });
      if (counts.size > COUNTS_KEPT) counts.delete(counts.keys().next().value);
    })
    .catch(() => {})
    .finally(() => countsRunning.delete(sessionId));
};

const transcriptExists = (sessionId, dir) => {
  try {
    return statSync(join(homedir(), ".claude", "projects", dir.replace(/[^a-zA-Z0-9]/g, "-"), `${sessionId}.jsonl`)).isFile();
  } catch {
    return false;
  }
};

/** The session's messages: the last `limit` with how many come before, or all of them with `limit: null`. */
export const readSessionHistory = async (sessionId, dir, limit) => {
  try {
    if (limit === null) return await ask("full", { sessionId, dir, limit: null });
    // Sessions stored elsewhere (another config folder) go through the plain full read.
    if (!transcriptExists(sessionId, dir)) return await readOnMainThread(sessionId, dir, limit);
    const tail = await ask("tail", { sessionId, dir, limit });
    if (tail.isWhole) return tail;
    const exact = counts.get(sessionId)?.index.get(tail.messages[0]?.uuid);
    refreshCounts(sessionId, dir);
    return exact ? { messages: tail.messages, hidden: exact[0], olderCount: exact[1] } : tail;
  } catch {
    return readOnMainThread(sessionId, dir, limit);
  }
};
