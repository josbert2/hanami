import { spawn } from "node:child_process";
import { homedir } from "node:os";
import { join } from "node:path";

export const MOBBIN_CLONE_DIR = join(homedir(), "root", "personal", "mobbin-clone-pro");

const MCP_TIMEOUT_MS = 60_000;
const MCP_PROTOCOL_VERSION = "2025-06-18";

export type McpRequester = (method: string, params: Record<string, unknown>) => Promise<unknown>;

// One short-lived stdio session with the mobbin-clone MCP: the library lives in its database, only the MCP reads it.
export const withMobbinMcp = async <Result>(work: (request: McpRequester) => Promise<Result>) => {
  // tsx directly, not through pnpm: killing pnpm leaves the server running with the pipe open.
  const child = spawn(join(MOBBIN_CLONE_DIR, "node_modules", ".bin", "tsx"), ["mcp/server.ts"], {
    cwd: MOBBIN_CLONE_DIR,
    stdio: ["pipe", "pipe", "ignore"],
  });
  const pending = new Map<number, { resolve: (value: unknown) => void; reject: (error: Error) => void }>();
  let nextId = 1;
  let buffer = "";
  child.stdout.setEncoding("utf8");
  child.stdout.on("data", (chunk: string) => {
    buffer += chunk;
    let newlineIndex = buffer.indexOf("\n");
    while (newlineIndex !== -1) {
      const line = buffer.slice(0, newlineIndex).trim();
      buffer = buffer.slice(newlineIndex + 1);
      newlineIndex = buffer.indexOf("\n");
      if (!line.startsWith("{")) continue;
      try {
        const message = JSON.parse(line);
        const waiter = pending.get(message.id);
        if (!waiter) continue;
        pending.delete(message.id);
        if (message.error) waiter.reject(new Error(message.error.message));
        else waiter.resolve(message.result);
      } catch {
        // Not a JSON-RPC line (a log that slipped into stdout).
      }
    }
  });
  const failAll = (error: Error) => {
    for (const waiter of pending.values()) waiter.reject(error);
    pending.clear();
  };
  child.on("error", failAll);
  child.on("exit", () => failAll(new Error("El MCP de mobbin-clone se cerró")));
  const timeoutId = setTimeout(() => {
    failAll(new Error("El MCP de mobbin-clone no respondió"));
    child.kill();
  }, MCP_TIMEOUT_MS);

  const request: McpRequester = (method, params) =>
    new Promise((resolve, reject) => {
      const id = nextId++;
      pending.set(id, { resolve, reject });
      child.stdin.write(`${JSON.stringify({ jsonrpc: "2.0", id, method, params })}\n`);
    });

  try {
    await request("initialize", {
      protocolVersion: MCP_PROTOCOL_VERSION,
      capabilities: {},
      clientInfo: { name: "react-scan-lens", version: "1.0.0" },
    });
    child.stdin.write(`${JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" })}\n`);
    return await work(request);
  } finally {
    clearTimeout(timeoutId);
    child.kill();
  }
};

export const callTool = async (request: McpRequester, name: string, toolArguments: Record<string, unknown>) => {
  const result = (await request("tools/call", { name, arguments: toolArguments })) as {
    content?: Array<{ type: string; text?: string }>;
    isError?: boolean;
  };
  const text = result.content?.find((part) => part.type === "text")?.text ?? "";
  if (result.isError) throw new Error(text || `Falló ${name}`);
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
};

