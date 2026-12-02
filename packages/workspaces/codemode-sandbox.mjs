// The child process codemode.mjs runs the model's code in: started with no network (its own network namespace), no
// files, processes or workers (Node's --permission) and no environment, so the only way out is the API below, which
// asks the host for each call over stdin/stdout, one JSON per line.
import { createInterface } from "node:readline";

const pending = new Map();
let nextCallId = 0;
const logs = [];
const send = (message) => process.stdout.write(`${JSON.stringify(message)}\n`);

const call = (name, args) =>
  new Promise((resolve, reject) => {
    const id = nextCallId++;
    pending.set(id, { resolve, reject });
    send({ type: "call", id, name, args });
  });

// `chats.leer(...)` → call("chats.leer", [...]): the namespaces and names come from the host, nothing else is reachable.
const apiFrom = (names) => {
  const api = {};
  for (const name of names) {
    const [space, method] = name.split(".");
    api[space] ??= {};
    api[space][method] = (...args) => call(name, args);
  }
  return api;
};

const show = (value) => (typeof value === "string" ? value : JSON.stringify(value));
const consoleProxy = { log: (...values) => logs.push(values.map(show).join(" ")), error: (...values) => logs.push(values.map(show).join(" ")) };

const run = async ({ code, names }) => {
  const api = apiFrom(names);
  const AsyncFunction = (async () => {}).constructor;
  // The code is the body of an async function: it gets the API spaces and console, and what it returns is the result.
  const body = new AsyncFunction(...Object.keys(api), "console", code);
  try {
    const result = await body(...Object.values(api), consoleProxy);
    send({ type: "done", result: result === undefined ? null : result, logs });
  } catch (error) {
    send({ type: "done", error: error instanceof Error ? `${error.name}: ${error.message}` : String(error), logs });
  }
};

createInterface({ input: process.stdin }).on("line", (line) => {
  const message = JSON.parse(line);
  if (message.type === "run") return void run(message);
  const waiting = pending.get(message.id);
  if (!waiting) return;
  pending.delete(message.id);
  if (message.error) waiting.reject(new Error(message.error));
  else waiting.resolve(message.result);
});
