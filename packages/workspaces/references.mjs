// Design references from the user's screen library (mobbin-clone-pro, its MCP served over HTTP on :3031): a plain
// search, a search planned by Claude from what the user is writing, and the screens pinned to each workspace.
import { query } from "@anthropic-ai/claude-agent-sdk";

const MOBBIN_MCP_URL = process.env.MOBBIN_MCP_URL ?? "http://127.0.0.1:3031/mcp";
const MCP_TIMEOUT_MS = 20_000;
const SEARCH_LIMIT = 24;
const PLAN_MODEL = "haiku";
const PLAN_QUERIES_MAX = 3;
const SUGGEST_LIMIT = 12;
const PLATFORMS = new Set(["web", "ios", "sites"]);

let nextRequestId = 1;
// Stateless streamable HTTP: one POST per call, the answer comes back as a single SSE message.
export const callTool = async (name, toolArguments) => {
  const response = await fetch(MOBBIN_MCP_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json, text/event-stream" },
    body: JSON.stringify({ jsonrpc: "2.0", id: nextRequestId++, method: "tools/call", params: { name, arguments: toolArguments } }),
    signal: AbortSignal.timeout(MCP_TIMEOUT_MS),
  }).catch(() => {
    throw new Error("La biblioteca de pantallas no responde (mobbin-pro en :3031)");
  });
  const body = await response.text();
  const dataLine = body.split("\n").find((line) => line.startsWith("data:"));
  const message = JSON.parse(dataLine ? dataLine.slice(5) : body);
  if (message.error) throw new Error(message.error.message);
  const text = message.result?.content?.find((part) => part.type === "text")?.text ?? "";
  if (message.result?.isError) throw new Error(text || `Falló ${name}`);
  return JSON.parse(text);
};

export const toReference = (screen) => ({
  id: screen.id,
  app: screen.app,
  platform: screen.platform,
  title: screen.title,
  type: screen.screen_type && screen.screen_type !== "Unclassified" ? screen.screen_type : "",
  flow: screen.flow ?? "",
  path: screen.image,
  imageUrl: screen.image_url ?? "",
  thumbUrl: screen.thumb_url ?? screen.image_url ?? "",
});

export const searchScreens = async ({ text, platform, limit = SEARCH_LIMIT }) => {
  const result = await callTool("search_screens", { query: text, limit, ...(PLATFORMS.has(platform) ? { platform } : {}) });
  return (result?.items ?? []).map(toReference);
};

// From a request in plain words to a few short English searches, then the screens they find (widening when short).
export const suggestScreens = async (requestText) => {
  const prompt = [
    "Traduces un pedido de interfaz a búsquedas para una librería de pantallas reales tipo Mobbin.",
    "La búsqueda es por palabras en inglés sobre nombre de app, título, tipo de pantalla, flujo y elementos de UI.",
    `Responde SOLO JSON: {"queries": ["..."], "platform": "web" | "ios" | "sites" | ""}. Hasta ${PLAN_QUERIES_MAX} búsquedas de 1 a 3 palabras, de la más específica a la más general.`,
    "platform: web para apps web o paneles, ios para móviles, sites para landings; vacío si no se sabe.",
    `\nPedido: ${String(requestText).slice(0, 2000)}`,
  ].join("\n");
  let answer = "";
  for await (const message of query({
    prompt,
    options: { model: PLAN_MODEL, maxTurns: 1, allowedTools: [], settingSources: [], permissionMode: "default", maxThinkingTokens: 0 },
  })) {
    if (message.type === "result" && message.subtype === "success") answer = message.result ?? "";
  }
  let plan = { queries: [], platform: "" };
  try {
    plan = JSON.parse(answer.slice(answer.indexOf("{"), answer.lastIndexOf("}") + 1));
  } catch {}
  const queries = (plan.queries ?? []).map(String).filter(Boolean).slice(0, PLAN_QUERIES_MAX);
  if (!queries.length) return { queries: [], references: [] };
  const attempts = [
    ...queries.map((text) => ({ text, platform: plan.platform })),
    ...queries.map((text) => ({ text })),
    ...queries.map((text) => ({ text: text.split(" ").at(-1) })),
  ];
  const found = new Map();
  for (const attempt of attempts) {
    if (found.size >= SUGGEST_LIMIT) break;
    for (const reference of await searchScreens({ ...attempt, limit: 6 })) found.set(reference.id, reference);
  }
  return { queries, platform: PLATFORMS.has(plan.platform) ? plan.platform : "", references: [...found.values()].slice(0, SUGGEST_LIMIT) };
};
