// Reads Claude transcripts off the main thread (like T3 Code's claudeHistoryWorker), in one of two modes:
// - "tail": the thread only shows the last messages, so it hands the SDK just the end of the .jsonl (a copy in a
//   private config folder) and grows the slice until it holds enough messages. 2 MB of a 91 MB transcript gives the
//   same last messages as the whole file, in ~80 ms instead of ~2 s.
// - "full": the whole transcript ("Cargar anteriores", and the exact count of older messages, done in the background).
import { mkdirSync, openSync, readSync, closeSync, statSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";
import { parentPort, workerData } from "node:worker_threads";

const MODE = workerData?.mode === "tail" ? "tail" : "full";
const REAL_PROJECTS = join(homedir(), ".claude", "projects");
const TAIL_ROOT = join(tmpdir(), `lens-history-tail-${process.pid}`);
const TAIL_START_BYTES = 2 * 1024 * 1024;
// A few messages more than asked: the first ones of a cut slice can be incomplete (a reply split across lines).
const TAIL_MARGIN = 12;

// The tail worker points the SDK at its own config folder before loading it, so it reads the sliced copies.
if (MODE === "tail") process.env.CLAUDE_CONFIG_DIR = TAIL_ROOT;
const { getSessionMessages } = await import("@anthropic-ai/claude-agent-sdk");

const projectFolder = (dir) => dir.replace(/[^a-zA-Z0-9]/g, "-");

const readTail = async (sessionId, dir, limit) => {
  const source = join(REAL_PROJECTS, projectFolder(dir), `${sessionId}.jsonl`);
  const size = statSync(source).size;
  const target = join(TAIL_ROOT, "projects", projectFolder(dir));
  mkdirSync(target, { recursive: true });
  for (let bytes = TAIL_START_BYTES; ; bytes *= 2) {
    const length = Math.min(size, bytes);
    const buffer = Buffer.alloc(length);
    const descriptor = openSync(source, "r");
    readSync(descriptor, buffer, 0, length, size - length);
    closeSync(descriptor);
    let text = buffer.toString("utf8");
    if (length < size) text = text.slice(text.indexOf("\n") + 1);
    writeFileSync(join(target, `${sessionId}.jsonl`), text);
    const messages = await getSessionMessages(sessionId, { dir });
    const isWhole = length >= size;
    if (isWhole || messages.length >= limit + TAIL_MARGIN) return { messages, isWhole };
  }
};

parentPort.on("message", async ({ id, sessionId, dir, limit }) => {
  try {
    if (MODE === "tail") {
      const { messages, isWhole } = await readTail(sessionId, dir, limit);
      const shown = messages.slice(-limit);
      const before = messages.slice(0, -limit);
      return parentPort.postMessage({
        id,
        messages: shown,
        isWhole,
        // Exact when the slice was the whole file; otherwise a floor, until the full count arrives.
        hidden: before.length,
        olderCount: before.filter((message) => message.type === "user" && !message.parent_tool_use_id).length,
      });
    }
    const all = await getSessionMessages(sessionId, { dir });
    if (limit === null || limit === undefined) return parentPort.postMessage({ id, messages: all, hidden: 0, olderCount: 0 });
    // Background count: each message's position and how many prompts come before it.
    let prompts = 0;
    const index = all.map((message) => {
      const entry = [message.uuid, prompts];
      if (message.type === "user" && !message.parent_tool_use_id) prompts += 1;
      return entry;
    });
    parentPort.postMessage({ id, index });
  } catch (error) {
    parentPort.postMessage({ id, error: error instanceof Error ? error.message : String(error) });
  }
});
