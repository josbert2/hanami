import { spawn } from "node:child_process";
import { createReadStream, existsSync } from "node:fs";
import type { IncomingMessage, ServerResponse } from "node:http";
import { join, normalize } from "node:path";
import type { Plugin } from "vite";
import { callTool, MOBBIN_CLONE_DIR, withMobbinMcp } from "./mobbin-mcp";

interface ReferenceRequest {
  comentario?: string;
  elemento?: string;
  plataforma?: string;
}

interface SearchPlan {
  queries: Array<string>;
  platform?: string;
}

interface MobbinScreen {
  id: number;
  app: string;
  platform: string;
  title: string;
  screen_type?: string;
  flow?: string | null;
  image: string;
}

interface DesignReference {
  id: number;
  app: string;
  plataforma: string;
  titulo: string;
  tipo: string;
  flujo: string;
  imagen: string;
  miniatura: string;
}

export const DESIGN_REFERENCES_PATH = "/__react-scan/referencias";

const CLAUDE_MODEL = "claude-opus-5";
const CLAUDE_TIMEOUT_MS = 90_000;
const MAX_QUERIES = 3;
const RESULTS_PER_QUERY = 4;
const MAX_REFERENCES = 6;
const PLATFORMS = new Set(["web", "ios", "sites"]);
const MOBBIN_IMAGES_DIR = join(MOBBIN_CLONE_DIR, "public", "real");
const MOBBIN_THUMBS_DIR = join(MOBBIN_IMAGES_DIR, "thumb");

const SEARCH_PLAN_PROMPT = [
  "Traduces un pedido de cambio de interfaz a búsquedas para una librería de pantallas reales (tipo Mobbin).",
  "La búsqueda es por palabras en inglés sobre: nombre de app, título, tipo de pantalla, flujo, categoría y elementos de UI.",
  'Responde SOLO un JSON: {"queries": ["...", "..."], "platform": "web" | "ios" | "sites"}.',
  `Hasta ${MAX_QUERIES} búsquedas cortas (1 a 3 palabras en inglés), de la más específica a la más general, por ejemplo "meeting list", "transcript", "calendar".`,
  "platform: web para apps web o paneles, ios para apps móviles, sites para landings o sitios de marketing.",
].join("\n");

const askSearchPlan = (referenceRequest: ReferenceRequest) =>
  new Promise<SearchPlan>((resolve, reject) => {
    const claudeProcess = spawn(
      "claude",
      [
        "-p",
        "--model",
        CLAUDE_MODEL,
        "--tools",
        "",
        "--strict-mcp-config",
        "--setting-sources",
        "",
        "--no-session-persistence",
        "--system-prompt",
        SEARCH_PLAN_PROMPT,
      ],
      { stdio: ["pipe", "pipe", "pipe"], timeout: CLAUDE_TIMEOUT_MS },
    );
    let standardOutput = "";
    claudeProcess.stdout.on("data", (chunk) => {
      standardOutput += chunk;
    });
    claudeProcess.on("error", reject);
    claudeProcess.on("close", () => {
      try {
        const plan: SearchPlan = JSON.parse(/\{[\s\S]*\}/.exec(standardOutput)?.[0] ?? "");
        resolve({ ...plan, queries: plan.queries.slice(0, MAX_QUERIES) });
      } catch {
        reject(new Error("claude no devolvió búsquedas"));
      }
    });
    claudeProcess.stdin.end(
      [
        `Pedido: ${referenceRequest.comentario ?? ""}`,
        referenceRequest.elemento && `Elemento: ${referenceRequest.elemento}`,
      ]
        .filter(Boolean)
        .join("\n"),
    );
  });

const MANUAL_SEARCH_LIMIT = 18;

const toThumbPath = (imagePath: string) => imagePath.replace(MOBBIN_IMAGES_DIR, MOBBIN_THUMBS_DIR);

const toReference = (screen: MobbinScreen): DesignReference => {
  const thumbPath = toThumbPath(screen.image);
  return {
    id: screen.id,
    app: screen.app,
    plataforma: screen.platform,
    titulo: screen.title,
    tipo: screen.screen_type ?? "",
    flujo: screen.flow ?? "",
    imagen: screen.image,
    miniatura: `${DESIGN_REFERENCES_PATH}/imagen?ruta=${encodeURIComponent(existsSync(thumbPath) ? thumbPath : screen.image)}`,
  };
};

const searchReferences = async (referenceRequest: ReferenceRequest) => {
  const plan = await askSearchPlan(referenceRequest);
  const platform = PLATFORMS.has(referenceRequest.plataforma ?? "")
    ? referenceRequest.plataforma
    : PLATFORMS.has(plan.platform ?? "")
      ? plan.platform
      : undefined;
  // The local library is mostly iOS and matches words literally: widen to every platform and to single words when a search comes back short.
  const searchAttempts = [
    ...plan.queries.map((query) => ({ query, platform })),
    ...plan.queries.map((query) => ({ query, platform: undefined })),
    ...plan.queries.map((query) => ({
      query: query.split(" ").at(-1) ?? query,
      platform: undefined,
    })),
  ];
  const screens = await withMobbinMcp(async (request) => {
    const foundScreens = new Map<number, MobbinScreen>();
    for (const searchAttempt of searchAttempts) {
      if (foundScreens.size >= MAX_REFERENCES) break;
      const result = await callTool(request, "search_screens", {
        query: searchAttempt.query,
        ...(searchAttempt.platform && { platform: searchAttempt.platform }),
        limit: RESULTS_PER_QUERY,
      });
      for (const screen of result?.items ?? []) foundScreens.set(screen.id, screen);
    }
    return [...foundScreens.values()];
  });
  return {
    busquedas: plan.queries,
    plataforma: platform ?? "",
    referencias: screens.slice(0, MAX_REFERENCES).map(toReference),
  };
};

const sendJson = (response: ServerResponse, statusCode: number, body: unknown) => {
  response.statusCode = statusCode;
  response.setHeader("content-type", "application/json");
  response.end(JSON.stringify(body));
};

const readBody = (request: IncomingMessage) =>
  new Promise<string>((resolve, reject) => {
    let body = "";
    request.on("data", (chunk) => {
      body += chunk;
    });
    request.on("end", () => resolve(body));
    request.on("error", reject);
  });

const sendImage = (response: ServerResponse, imagePath: string) => {
  const safePath = normalize(imagePath);
  if (
    !safePath.startsWith(`${MOBBIN_IMAGES_DIR}/`) ||
    !safePath.endsWith(".webp") ||
    !existsSync(safePath)
  ) {
    response.statusCode = 404;
    response.end();
    return;
  }
  response.setHeader("content-type", "image/webp");
  response.setHeader("cache-control", "public, max-age=86400");
  createReadStream(safePath).pipe(response);
};

const handleRequest = async (request: IncomingMessage, response: ServerResponse) => {
  const requestUrl = new URL(request.url ?? "/", "http://localhost");
  if (requestUrl.pathname === `${DESIGN_REFERENCES_PATH}/imagen` && request.method === "GET") {
    sendImage(response, requestUrl.searchParams.get("ruta") ?? "");
    return;
  }
  // A plain search of the library (no AI plan), for picking screens by hand, e.g. for a kit.
  if (requestUrl.pathname === `${DESIGN_REFERENCES_PATH}/buscar` && request.method === "GET") {
    const query = requestUrl.searchParams.get("q")?.trim() ?? "";
    if (!query) {
      sendJson(response, 400, { error: "Escribe qué pantalla buscas" });
      return;
    }
    const result = await withMobbinMcp((mcpRequest) =>
      callTool(mcpRequest, "search_screens", { query, limit: MANUAL_SEARCH_LIMIT }),
    );
    sendJson(response, 200, { referencias: (result?.items ?? []).map(toReference) });
    return;
  }
  if (requestUrl.pathname === DESIGN_REFERENCES_PATH && request.method === "POST") {
    const referenceRequest: ReferenceRequest = JSON.parse((await readBody(request)) || "{}");
    if (!referenceRequest.comentario?.trim() && !referenceRequest.elemento?.trim()) {
      sendJson(response, 400, { error: "Escribe qué quieres cambiar" });
      return;
    }
    sendJson(response, 200, await searchReferences(referenceRequest));
    return;
  }
  response.statusCode = 404;
  response.end();
};

export const designReferences = (): Plugin => ({
  name: "react-scan-lens-design-references",
  configureServer(server) {
    server.middlewares.use((request, response, next) => {
      if (!request.url?.startsWith(DESIGN_REFERENCES_PATH)) {
        next();
        return;
      }
      handleRequest(request, response).catch((error: Error) => {
        sendJson(response, 502, { error: error.message });
      });
    });
  },
});
