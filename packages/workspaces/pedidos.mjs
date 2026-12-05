// Pedidos: the to-do list of a workspace, kept by you on the board and by Claude through its own tools. Each pedido
// goes Pendiente → Trabajando → Para revisar → Listo. A pedido you add while Claude is working reaches it mid-run
// (a PostToolUse hook hands it over), so it can say "tengo un pedido nuevo" and apply it.
import { randomUUID } from "node:crypto";
import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
import { homedir } from "node:os";
import { join } from "node:path";
import { createSdkMcpServer, tool } from "@anthropic-ai/claude-agent-sdk";

// zod comes with the Agent SDK (its peer); resolving it from there avoids a second copy.
const { z } = await import(pathToFileURL(createRequire(import.meta.resolve("@anthropic-ai/claude-agent-sdk")).resolve("zod")).href);

const PEDIDOS_DIR = join(homedir(), ".config", "react-scan-lens");
const PEDIDOS_FILE = join(PEDIDOS_DIR, "pedidos.json");
export const PEDIDO_STATES = ["pendiente", "trabajando", "revisar", "listo"];
const DONE_KEEP = 40;

const readAll = () => {
  try {
    return JSON.parse(readFileSync(PEDIDOS_FILE, "utf8"));
  } catch {
    return {};
  }
};
const writeAll = (all) => {
  mkdirSync(PEDIDOS_DIR, { recursive: true });
  // Whole or nothing (temp file + rename), so a crash never leaves the list half written.
  const temporary = `${PEDIDOS_FILE}.${process.pid}.tmp`;
  writeFileSync(temporary, `${JSON.stringify(all, null, 2)}\n`);
  renameSync(temporary, PEDIDOS_FILE);
};

// Every pedido has a number of its own in its workspace (#1, #2…), in the order they were written; old ones
// without it get theirs the first time the list is read, and keep it.
export const listPedidos = (workspaceId) => {
  const all = readAll();
  const pedidos = all[workspaceId] ?? [];
  if (pedidos.some((pedido) => !Number.isInteger(pedido.number))) {
    let next = Math.max(0, ...pedidos.map((pedido) => pedido.number ?? 0)) + 1;
    for (const pedido of [...pedidos].sort((a, b) => a.createdAt - b.createdAt)) if (!Number.isInteger(pedido.number)) pedido.number = next++;
    all[workspaceId] = pedidos;
    writeAll(all);
  }
  return pedidos;
};
// "#12", "12" or the internal id: all point to the same pedido.
export const findPedido = (pedidos, ref) => {
  const clean = String(ref ?? "").trim().replace(/^#/, "");
  return pedidos.find((pedido) => pedido.id === clean) ?? (/^\d+$/.test(clean) ? pedidos.find((pedido) => pedido.number === Number(clean)) : undefined);
};
const nextNumber = (workspaceId) => Math.max(0, ...listPedidos(workspaceId).map((pedido) => pedido.number ?? 0), readAll()[`${workspaceId}:last`] ?? 0) + 1;

const savePedidos = (workspaceId, pedidos) => {
  const all = readAll();
  // Old finished ones fall off so the file doesn't grow forever.
  const done = pedidos.filter((pedido) => pedido.state === "listo").sort((a, b) => b.updatedAt - a.updatedAt);
  const dropped = new Set(done.slice(DONE_KEEP).map((pedido) => pedido.id));
  all[workspaceId] = pedidos.filter((pedido) => !dropped.has(pedido.id));
  writeAll(all);
};

export const createPedido = (workspaceId, { title, detail = "", source = "tu", state = "pendiente", runId = null, delivery = null }) => {
  const clean = String(title ?? "").trim().slice(0, 200);
  if (!clean) throw new Error("El pedido necesita un título");
  const now = Date.now();
  const number = nextNumber(workspaceId);
  const pedido = {
    id: randomUUID().slice(0, 8),
    number,
    title: clean,
    detail: String(detail ?? "").trim().slice(0, 4000),
    state: PEDIDO_STATES.includes(state) ? state : "pendiente",
    source: source === "claude" ? "claude" : "tu",
    createdAt: now,
    updatedAt: now,
    runId,
    deliveredTo: runId ? [runId] : [],
    // How it reaches a run that is already working: "now" (next step), "queue" (when the current one is done) or
    // "hold" (only when you send it). Empty follows the board's switches.
    delivery: ["now", "queue", "hold"].includes(delivery) ? delivery : null,
    note: "",
  };
  savePedidos(workspaceId, [...listPedidos(workspaceId), pedido]);
  const all = readAll();
  all[`${workspaceId}:last`] = number;
  writeAll(all);
  return pedido;
};

export const updatePedido = (workspaceId, id, changes) => {
  const pedidos = listPedidos(workspaceId);
  const pedido = findPedido(pedidos, id);
  if (!pedido) throw new Error(`No hay un pedido ${id}`);
  if (changes.title !== undefined) pedido.title = String(changes.title).trim().slice(0, 200) || pedido.title;
  if (changes.detail !== undefined) pedido.detail = String(changes.detail).trim().slice(0, 4000);
  if (changes.state !== undefined && PEDIDO_STATES.includes(changes.state)) pedido.state = changes.state;
  if (changes.note !== undefined) pedido.note = String(changes.note).trim().slice(0, 600);
  if (changes.delivery !== undefined) pedido.delivery = ["now", "queue", "hold"].includes(changes.delivery) ? changes.delivery : null;
  if (changes.runId !== undefined) {
    pedido.runId = changes.runId;
    // The run that works on it already knows it, so the mid-run hook doesn't hand it over again.
    if (changes.runId && !pedido.deliveredTo?.includes(changes.runId)) pedido.deliveredTo = [...(pedido.deliveredTo ?? []), changes.runId];
  }
  pedido.updatedAt = Date.now();
  savePedidos(workspaceId, pedidos);
  return pedido;
};

export const deletePedido = (workspaceId, id) => savePedidos(workspaceId, listPedidos(workspaceId).filter((pedido) => pedido.id !== id));

// Pending pedidos you wrote that this run hasn't seen yet; handing them over marks them as delivered to it.
// What a working run gets after its next tool: every "now" pedido at once, and the oldest "queue" one only when
// the run has nothing left in "trabajando". Returns { now, next }.
export const takeNewPedidos = (workspaceId, runId, { auto = true, queue = false } = {}) => {
  const pedidos = listPedidos(workspaceId);
  const fresh = pedidos.filter((pedido) => pedido.source === "tu" && pedido.state === "pendiente" && !pedido.deliveredTo?.includes(runId));
  const mode = (pedido) => pedido.delivery ?? (auto ? (queue ? "queue" : "now") : "hold");
  const now = fresh.filter((pedido) => mode(pedido) === "now");
  // Busy while anything this run took (or is working on) isn't finished yet.
  const busy = now.length > 0 || pedidos.some((pedido) => (pedido.runId === runId && pedido.state === "trabajando") || (pedido.deliveredTo?.includes(runId) && ["pendiente", "trabajando"].includes(pedido.state)));
  const next = busy ? null : fresh.filter((pedido) => mode(pedido) === "queue").sort((a, b) => a.createdAt - b.createdAt)[0] ?? null;
  const handed = [...now, ...(next ? [next] : [])];
  if (!handed.length) return { now: [], next: null };
  const at = Date.now();
  for (const pedido of handed) {
    pedido.deliveredTo = [...(pedido.deliveredTo ?? []), runId];
    // When and how it reached each run, so the thread can show "Llegó del tablero" in its place.
    // Kept to the last 20 runs, so a pedido that waits through many runs doesn't grow forever.
    pedido.arrivals = Object.fromEntries(Object.entries({ ...(pedido.arrivals ?? {}), [runId]: { at, mode: pedido === next ? "queue" : "now" } }).slice(-20));
    pedido.deliveredTo = pedido.deliveredTo.slice(-20);
  }
  savePedidos(workspaceId, pedidos);
  return { now, next };
};

const describe = (pedido) => `#${pedido.number} [${pedido.state}] ${pedido.title}${pedido.detail ? ` — ${pedido.detail.slice(0, 300)}` : ""}`;

// What Claude reads when a pedido arrives mid-run.
export const newPedidosNote = ({ now, next }) =>
  [
    now.length ? newPedidosNoteAll(now) : "",
    next ? `Sigue el próximo pedido de la cola del tablero:\n- ${describe(next)}\nAvísalo en una línea ("Sigo con el próximo pedido: …"), márcalo "trabajando" con actualizar_pedido y hazlo ahora. Al terminar márcalo "revisar"; el siguiente de la cola te llega solo.` : "",
  ].filter(Boolean).join("\n\n");
const newPedidosNoteAll = (pedidos) =>
  `Llegó ${pedidos.length === 1 ? "un pedido nuevo" : `${pedidos.length} pedidos nuevos`} del tablero:\n${pedidos.map((pedido) => `- ${describe(pedido)}`).join("\n")}\nAvísalo en una línea ("Tengo un pedido nuevo: …, lo aplico") y aplícalo: si es corto, ahora; si no, apenas termines lo que estás haciendo. Márcalo con actualizar_pedido (trabajando al empezar, revisar al terminar).`;

// The rules that make Claude keep the list up to date.
export const PEDIDOS_RULES = `Gestor de pedidos: este workspace tiene un tablero de pedidos y tú lo mantienes con las herramientas del servidor "pedidos".
- Cuando el usuario te pida algo concreto (una tarea, un arreglo, un cambio), anótalo con anotar_pedido con un título corto y claro, en estado "trabajando", antes de empezar. Si pide varias cosas, un pedido por cada una. No anotes saludos ni preguntas sueltas.
- Si el pedido ya existe (míralo con ver_pedidos), no lo dupliques: actualízalo. No cambies el título de los pedidos que anotó el usuario.
- Al terminar cada uno, márcalo "revisar" con actualizar_pedido y una nota de una línea con lo que hiciste. Si quedó algo pendiente, déjalo en "pendiente" con la nota de qué falta.
- Si en medio del trabajo te llega un aviso de pedido nuevo del tablero, dilo en una línea y aplícalo.`;

// The in-process MCP server Claude uses for this run. A warm session keeps one server for many runs, so it passes a
// function that answers the run in progress.
export const pedidosServer = (workspaceId, runIdOrGetter, onChange = () => {}) => {
  const currentRunId = typeof runIdOrGetter === "function" ? runIdOrGetter : () => runIdOrGetter;
  return createSdkMcpServer({
    name: "pedidos",
    version: "1.0.0",
    tools: [
      tool(
        "anotar_pedido",
        "Anota un pedido del usuario en el tablero del workspace. Devuelve su id.",
        { title: z.string().describe("Título corto del pedido, en imperativo"), detail: z.string().optional().describe("Detalle o criterio de listo"), state: z.enum(["pendiente", "trabajando", "revisar"]).optional() },
        async ({ title, detail, state }) => {
          const pedido = createPedido(workspaceId, { title, detail, source: "claude", state: state ?? "trabajando", runId: currentRunId() });
          onChange();
          return { content: [{ type: "text", text: `Anotado ${describe(pedido)}` }] };
        },
      ),
      tool(
        "actualizar_pedido",
        "Cambia el estado de un pedido (pendiente, trabajando, revisar, listo) y deja una nota de una línea.",
        { id: z.string(), state: z.enum(["pendiente", "trabajando", "revisar", "listo"]).optional(), note: z.string().optional(), title: z.string().optional() },
        async ({ id, state, note, title }) => {
          const current = findPedido(listPedidos(workspaceId), id);
          // The titles you wrote are yours: Claude can only retitle its own pedidos.
          const pedido = updatePedido(workspaceId, id, { state, note, ...(current?.source === "claude" ? { title } : {}), ...(state === "trabajando" ? { runId: currentRunId() } : {}) });
          onChange();
          return { content: [{ type: "text", text: `Actualizado ${describe(pedido)}` }] };
        },
      ),
      tool("ver_pedidos", "Lista los pedidos del workspace que no están listos.", {}, async () => {
        const open = listPedidos(workspaceId).filter((pedido) => pedido.state !== "listo");
        return { content: [{ type: "text", text: open.length ? open.map(describe).join("\n") : "No hay pedidos abiertos." }] };
      }),
    ],
  });
};

// The "Llegó del tablero" items of the given runs, for a session's thread.
export const pedidoArrivals = (workspaceId, runIds) => {
  const wanted = new Set(runIds);
  return listPedidos(workspaceId).flatMap((pedido) =>
    Object.entries(pedido.arrivals ?? {})
      .filter(([runId]) => wanted.has(runId))
      .map(([runId, arrival]) => ({ kind: "pedido-in", id: `pedido-in-${pedido.id}-${runId}`, at: arrival.at, pedidoId: pedido.id, number: pedido.number, title: pedido.title, mode: arrival.mode })),
  );
};
