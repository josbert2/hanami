// Codex (the `codex` CLI, signed in with ChatGPT) as the agent of a chat. `codex exec --json` runs the turn and prints
// its events; they come out here as the same messages the Claude Agent SDK gives, so the thread, the usage gauge and the
// run's end work the same. The chat is also written as a Claude Code transcript (~/.claude/projects/<cwd>/<id>.jsonl):
// the chat list, the history and reopening a chat read those files and need nothing else. Each line is marked
// `entrypoint: "codex"`, and the next message of that chat resumes the Codex thread (codex exec resume <id>).
import { execFile, spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { appendFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";
import { createInterface } from "node:readline";

export const CODEX_PREFIX = "codex:";
export const isCodexModel = (model) => typeof model === "string" && model.startsWith(CODEX_PREFIX);
const codexSlug = (model) => model.slice(CODEX_PREFIX.length);

// Workspaces' efforts are Codex's too (Codex adds «ultra», not offered here).
const EFFORTS = new Set(["low", "medium", "high", "xhigh", "max"]);
// Without approvals in `exec`, «Pide permiso» can only read; the rest edit inside the project, and «Acceso total» is
// Codex without sandbox.
const SANDBOX_BY_ACCESS = { ask: "read-only", edits: "workspace-write", sandbox: "workspace-write", full: "danger-full-access" };

const transcriptFile = (cwd, threadId) => join(homedir(), ".claude", "projects", cwd.replace(/[^a-zA-Z0-9]/g, "-"), `${threadId}.jsonl`);

const lastUuid = (file) => {
  try {
    const lines = readFileSync(file, "utf8").trimEnd().split("\n");
    for (let index = lines.length - 1; index >= 0; index -= 1) {
      const uuid = JSON.parse(lines[index]).uuid;
      if (uuid) return uuid;
    }
  } catch {}
  return null;
};

// A chat is Codex's when its transcript was written here.
export const isCodexSession = (cwd, sessionId) => {
  if (!sessionId) return false;
  try {
    const head = readFileSync(transcriptFile(cwd, sessionId), "utf8").slice(0, 4000);
    return head.includes('"entrypoint":"codex"');
  } catch {
    return false;
  }
};

const runCli = (args, timeout = 15_000) =>
  new Promise((resolveRun) => {
    execFile("codex", args, { timeout, maxBuffer: 32 * 1024 * 1024 }, (error, stdout, stderr) => resolveRun({ ok: !error, stdout: String(stdout), stderr: String(stderr) }));
  });

// The models the signed-in account can pick (the ones Codex lists; the hidden ones stay hidden). Kept ten minutes.
let modelsCache = { at: 0, models: [] };
export const codexModels = async () => {
  if (Date.now() - modelsCache.at < 600_000 && modelsCache.models.length) return modelsCache.models;
  const { ok, stdout } = await runCli(["debug", "models"]);
  if (!ok) return modelsCache.models;
  try {
    const models = JSON.parse(stdout).models
      .filter((model) => model.visibility === "list")
      .map((model) => ({
        id: `${CODEX_PREFIX}${model.slug}`,
        label: model.display_name.replace(/^GPT-([\d.]+)-/, "GPT-$1 "),
        description: model.description ?? "",
        defaultEffort: model.default_reasoning_level ?? "medium",
        efforts: model.supported_reasoning_levels.map((level) => level.effort).filter((effort) => EFFORTS.has(effort)),
      }));
    modelsCache = { at: Date.now(), models };
  } catch {}
  return modelsCache.models;
};

export const codexLoginStatus = async () => {
  const { stdout, stderr } = await runCli(["login", "status"], 10_000);
  const text = `${stdout}${stderr}`.trim();
  return { loggedIn: /logged in/i.test(text) && !/not logged in/i.test(text), text };
};

// `codex login`: opens the ChatGPT sign-in in the browser and waits for it (up to 10 minutes).
let loginProcess = null;
export const startCodexLogin = () => {
  if (loginProcess) return { started: false };
  loginProcess = spawn("codex", ["login"], { stdio: "ignore", detached: false });
  const done = () => {
    loginProcess = null;
  };
  loginProcess.on("exit", done);
  loginProcess.on("error", done);
  setTimeout(() => loginProcess?.kill(), 600_000).unref();
  return { started: true };
};

const toolUse = (id, name, input) => ({ type: "tool_use", id, name, input });
const toolResult = (id, output, isError) => ({ type: "tool_result", tool_use_id: id, content: output || "(sin salida)", is_error: isError });

// One Codex item → the tool call it is, in Claude's names so the thread draws it like one of its own.
const itemTool = (item) => {
  if (item.type === "command_execution") return [toolUse(item.id, "Bash", { command: String(item.command ?? "").replace(/^\/usr\/bin\/\w+ -lc (['"])([\s\S]*)\1$/, "$2") })];
  if (item.type === "file_change") return (item.changes ?? []).map((change, index) => toolUse(`${item.id}-${index}`, change.kind === "add" ? "Write" : "Edit", { file_path: change.path, codexChange: change.kind }));
  if (item.type === "mcp_tool_call") return [toolUse(item.id, `mcp__${item.server}__${item.tool}`, item.arguments ?? {})];
  if (item.type === "web_search") return [toolUse(item.id, "WebSearch", { query: item.query ?? "" })];
  if (item.type === "todo_list") return [toolUse(item.id, "TodoWrite", { todos: (item.items ?? []).map((entry) => ({ content: entry.text, activeForm: entry.text, status: entry.completed ? "completed" : "pending" })) })];
  return [];
};
const itemResults = (item) => {
  if (item.type === "command_execution") return [toolResult(item.id, item.aggregated_output, item.exit_code !== 0 && item.exit_code != null)];
  if (item.type === "file_change") return (item.changes ?? []).map((change, index) => toolResult(`${item.id}-${index}`, `${change.kind === "add" ? "Creado" : change.kind === "delete" ? "Borrado" : "Editado"}: ${change.path}`, item.status === "failed"));
  if (item.type === "mcp_tool_call") return [toolResult(item.id, item.error?.message ?? JSON.stringify(item.result?.content ?? item.result ?? ""), item.status === "failed")];
  if (item.type === "web_search" || item.type === "todo_list") return [toolResult(item.id, "Listo", false)];
  return [];
};

// The Codex thread behind a chat: the last one its lines name, or the chat itself when Codex started it (its id is the
// thread's). None for a Claude chat that never had a Codex turn.
const codexThreadOf = (cwd, chatId) => {
  let text;
  try {
    text = readFileSync(transcriptFile(cwd, chatId), "utf8");
  } catch {
    return null;
  }
  const named = text.lastIndexOf('"codexThread":"');
  if (named >= 0) return text.slice(named + 15, text.indexOf('"', named + 15));
  return text.slice(0, 4000).includes('"entrypoint":"codex"') ? chatId : null;
};

// The plain text of a Claude chat, for the Codex thread that takes it over to know what was said.
const claudeTalk = (cwd, chatId) => {
  const talk = [];
  try {
    for (const raw of readFileSync(transcriptFile(cwd, chatId), "utf8").split("\n")) {
      if (!raw) continue;
      const line = JSON.parse(raw);
      if ((line.type !== "user" && line.type !== "assistant") || line.isMeta || line.isSidechain || line.entrypoint === "codex") continue;
      const content = line.message?.content;
      const text = typeof content === "string" ? content : Array.isArray(content) ? content.filter((block) => block.type === "text").map((block) => block.text).join("\n") : "";
      if (text.trim() && !text.startsWith("<")) talk.push(`${line.type === "user" ? "Usuario" : "Asistente"}: ${text.trim()}`);
    }
  } catch {}
  return talk.join("\n\n").slice(-40_000);
};

// Runs one turn and yields Claude-shaped messages. `chatId` is the chat it goes in: Codex resumes that chat's thread,
// or starts one (told what was said, if the chat was Claude's until now). Without it, a new chat starts with the thread.
// The chat keeps its id either way, so it stays one chat in the list.
// `instructions` are Workspaces' rules for the chat (what Claude gets appended to its system prompt), plus the project's
// CLAUDE.md when it has no AGENTS.md (Codex only reads that one). `images` are the composer's: { mediaType, data }.
// `mcpServers` are the run's; the HTTP ones (Tareas, Doop, a bot's connectors) go to Codex too, the in-process ones can't.
export async function* runCodexTurn({ cwd, model, effort, access, prompt, chatId, instructions = "", images = [], mcpServers = {}, addDirs = [], signal }) {
  const threadId = chatId ? codexThreadOf(cwd, chatId) : null;
  const talk = chatId && !threadId ? claudeTalk(cwd, chatId) : "";
  const input = talk ? `Esta conversación venía de otro modelo. Lo que se habló hasta ahora:\n\n${talk}\n\n---\n\n${prompt}` : prompt;
  const slug = codexSlug(model);
  const sandbox = SANDBOX_BY_ACCESS[access] ?? "workspace-write";
  const config = ["-c", `model_reasoning_effort="${EFFORTS.has(effort) ? effort : "medium"}"`, "-c", `sandbox_mode="${sandbox}"`];
  let projectRules = "";
  if (!existsSync(join(cwd, "AGENTS.md"))) {
    try {
      projectRules = readFileSync(join(cwd, "CLAUDE.md"), "utf8");
    } catch {}
  }
  const readText = (file) => {
    try {
      return readFileSync(file, "utf8").trim();
    } catch {
      return "";
    }
  };
  // What Claude Code loads on its own: the user's global rules and this project's memory index. And where the earlier
  // chats are, so a question about something done before gets looked up instead of guessed.
  const projectDir = join(homedir(), ".claude", "projects", cwd.replace(/[^a-zA-Z0-9]/g, "-"));
  const globalRules = readText(join(homedir(), ".claude", "CLAUDE.md"));
  const memory = readText(join(projectDir, "memory", "MEMORY.md"));
  const history = `Los chats anteriores de este proyecto (con Claude o contigo) están en ${projectDir}/*.jsonl, uno por chat, y la memoria en ${projectDir}/memory/. Si te preguntan por algo que se hizo antes y no está en esta conversación, búscalo ahí con rg (y en la base de conocimiento) antes de decir que no lo sabes.`;
  const developer = [
    instructions,
    globalRules && `Reglas globales del usuario (~/.claude/CLAUDE.md):\n\n${globalRules}`,
    projectRules && `Instrucciones del proyecto (CLAUDE.md):\n\n${projectRules}`,
    memory && `Memoria del proyecto (índice; cada línea apunta a un archivo en ${projectDir}/memory/):\n\n${memory}`,
    history,
  ].filter(Boolean).join("\n\n").slice(0, 100_000);
  for (const [name, server] of Object.entries(mcpServers)) {
    if (server?.type !== "http" || !server.url || !/^[\w-]+$/.test(name)) continue;
    config.push("-c", `mcp_servers.${name}.url=${JSON.stringify(server.url)}`);
    const headers = Object.entries(server.headers ?? {}).map(([key, value]) => `${JSON.stringify(key)}=${JSON.stringify(String(value))}`);
    if (headers.length) config.push("-c", `mcp_servers.${name}.http_headers={${headers.join(",")}}`);
    // `exec` has no one to ask: the chat's tools run without asking, like Claude's in-process ones.
    config.push("-c", `mcp_servers.${name}.default_tools_approval_mode="approve"`);
  }
  if (developer) config.push("-c", `developer_instructions=${JSON.stringify(developer)}`);
  const imageDir = images.length ? mkdtempSync(join(tmpdir(), "codex-img-")) : null;
  const imageArgs = images.map((image, index) => {
    const file = join(imageDir, `imagen-${index + 1}.${(image.mediaType.split("/")[1] ?? "png").replace("jpeg", "jpg")}`);
    writeFileSync(file, Buffer.from(image.data, "base64"));
    return `--image=${file}`;
  });
  const common = ["--json", "--skip-git-repo-check", "-m", slug, ...config, ...imageArgs];
  const args = threadId ? ["exec", "resume", ...common, threadId, "-"] : ["exec", ...common, "-C", cwd, ...addDirs.flatMap((dir) => ["--add-dir", dir]), "-"];
  const child = spawn("codex", args, { cwd, stdio: ["pipe", "pipe", "pipe"], env: process.env });
  child.stdin.end(input);
  const onAbort = () => child.kill("SIGTERM");
  signal?.addEventListener("abort", onAbort, { once: true });
  let stderr = "";
  child.stderr.on("data", (chunk) => {
    stderr = `${stderr}${chunk}`.slice(-4000);
  });
  const exited = new Promise((resolveExit) => child.on("close", (code) => resolveExit(code)));
  if (imageDir) exited.then(() => rmSync(imageDir, { recursive: true, force: true }));

  const startedAt = Date.now();
  let sessionId = chatId ?? null;
  let codexThread = threadId;
  // A chat that goes on hangs from its last line: the history follows that chain back from the end.
  let parentUuid = chatId ? lastUuid(transcriptFile(cwd, chatId)) : null;
  const pending = [];
  // Every message also goes to the transcript; before Codex names the thread, they wait.
  const record = (message) => {
    const line = { parentUuid, isSidechain: false, type: message.type, message: message.message, uuid: message.uuid, timestamp: new Date().toISOString(), userType: "external", entrypoint: "codex", cwd, sessionId, codexThread, version: "codex" };
    parentUuid = message.uuid;
    if (!codexThread) return pending.push(line);
    const file = transcriptFile(cwd, sessionId);
    mkdirSync(join(file, ".."), { recursive: true });
    appendFileSync(file, `${JSON.stringify(line)}\n`);
  };
  const assistant = (content, usage) => ({ type: "assistant", uuid: randomUUID(), session_id: sessionId, parent_tool_use_id: null, message: { id: randomUUID(), role: "assistant", model: slug, content, ...(usage ? { usage } : {}) } });
  const user = (content) => ({ type: "user", uuid: randomUUID(), session_id: sessionId, parent_tool_use_id: null, message: { role: "user", content } });

  // The images stay in the chat's history, like Claude's.
  record(user(images.length ? [...images.map((image) => ({ type: "image", source: { type: "base64", media_type: image.mediaType, data: image.data } })), { type: "text", text: prompt }] : prompt));
  let usage = null;
  let failure = null;
  const started = new Set();
  const lines = createInterface({ input: child.stdout });
  for await (const raw of lines) {
    let event;
    try {
      event = JSON.parse(raw);
    } catch {
      continue;
    }
    if (event.type === "thread.started") {
      codexThread = event.thread_id;
      sessionId ??= codexThread;
      for (const line of pending.splice(0)) {
        Object.assign(line, { sessionId, codexThread });
        const file = transcriptFile(cwd, sessionId);
        mkdirSync(join(file, ".."), { recursive: true });
        appendFileSync(file, `${JSON.stringify(line)}\n`);
      }
      yield { type: "system", subtype: "init", session_id: sessionId, model: slug, cwd };
      continue;
    }
    const item = event.item;
    if (event.type === "item.started" && item) {
      const tools = itemTool(item);
      if (tools.length) {
        started.add(item.id);
        const message = assistant(tools);
        record(message);
        yield message;
      }
      continue;
    }
    if (event.type === "item.completed" && item) {
      if (item.type === "agent_message" && item.text?.trim()) {
        const message = assistant([{ type: "text", text: item.text }]);
        record(message);
        yield message;
      } else if (item.type === "reasoning" && item.text?.trim()) {
        yield { type: "stream_event", parent_tool_use_id: null, session_id: sessionId, event: { type: "content_block_delta", delta: { thinking: item.text } } };
      } else if (item.type === "error") {
        const message = assistant([{ type: "text", text: `Codex: ${item.message}` }]);
        record(message);
        yield message;
      } else {
        // Items that came whole (no item.started) get their call first, so the result has a row to land on.
        const results = itemResults(item);
        if (!results.length) continue;
        if (!started.has(item.id)) {
          const call = assistant(itemTool(item));
          record(call);
          yield call;
        }
        {
          const message = user(results);
          record(message);
          yield message;
        }
      }
      continue;
    }
    if (event.type === "turn.completed") {
      usage = event.usage ?? null;
      continue;
    }
    if (event.type === "turn.failed") failure = event.error?.message ?? "Codex no pudo terminar";
    if (event.type === "error") failure = event.message ?? failure;
  }
  const code = await exited;
  signal?.removeEventListener("abort", onAbort);
  if (signal?.aborted) throw new Error("Cancelado");
  if (usage) {
    // Context gauge and turn tokens: the cached part of the input counts as cache read, like Claude's.
    const message = assistant([], { input_tokens: Math.max(0, (usage.input_tokens ?? 0) - (usage.cached_input_tokens ?? 0)), cache_read_input_tokens: usage.cached_input_tokens ?? 0, cache_creation_input_tokens: 0, output_tokens: (usage.output_tokens ?? 0) + (usage.reasoning_output_tokens ?? 0) });
    yield message;
  }
  if (failure || (code !== 0 && !usage)) {
    const text = failure || stderr.trim().split("\n").slice(-3).join("\n") || `codex terminó con código ${code}`;
    throw new Error(/not logged in|login/i.test(text) ? "Codex no tiene sesión: inicia sesión en Ajustes → Modelos o con `codex login`" : text);
  }
  yield { type: "result", subtype: "success", is_error: false, session_id: sessionId, duration_ms: Date.now() - startedAt, modelUsage: {} };
}

export const codexTranscriptExists = (cwd, threadId) => existsSync(transcriptFile(cwd, threadId));
