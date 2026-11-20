import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import type { IncomingMessage, ServerResponse } from "node:http";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import type { Plugin } from "vite";

// What was copied, created and sent from Lens, by page origin (docs/mockups manual-20261120-historial, variante 3).
// It lives here and not in the page's localStorage because every emulated project runs on its own port.
export const HISTORY_PATH = "/__react-scan/historial";
const HISTORY_FILE = join(homedir(), ".config", "react-scan-lens", "lens-historial.json");
const MAX_ITEMS = 400;
const MAX_TEXT_CHARS = 200_000;
const MAX_FIELD_CHARS = 2_000;
const KINDS = new Set(["copiado", "creado", "enviado"]);

interface HistoryItem {
  id: string;
  kind: string;
  title: string;
  text?: string;
  previewUrl?: string;
  link?: string;
  meta?: string;
  origin: string;
  url: string;
  at: number;
}

const readItems = (): Array<HistoryItem> => {
  try {
    const items: unknown = JSON.parse(readFileSync(HISTORY_FILE, "utf8"));
    return Array.isArray(items) ? items : [];
  } catch {
    return [];
  }
};

const writeItems = (items: Array<HistoryItem>) => {
  if (!existsSync(dirname(HISTORY_FILE))) mkdirSync(dirname(HISTORY_FILE), { recursive: true });
  writeFileSync(HISTORY_FILE, JSON.stringify(items.slice(-MAX_ITEMS)));
};

const sendJson = (response: ServerResponse, status: number, body: unknown) => {
  response.statusCode = status;
  response.setHeader("Content-Type", "application/json");
  response.end(JSON.stringify(body));
};

const readBody = (request: IncomingMessage) =>
  new Promise<string>((resolve, reject) => {
    const chunks: Array<Buffer> = [];
    request.on("data", (chunk: Buffer) => chunks.push(chunk));
    request.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    request.on("error", reject);
  });

const field = (value: unknown, max = MAX_FIELD_CHARS) => (typeof value === "string" && value ? value.slice(0, max) : undefined);

export const lensHistory = (): Plugin => ({
  name: "react-scan-lens-history",
  apply: "serve",
  configureServer: (server) => {
    server.middlewares.use(HISTORY_PATH, async (request, response) => {
      try {
        if (request.method === "GET") {
          const origin = new URL(request.url ?? "", "http://localhost").searchParams.get("origen");
          const items = readItems().filter((item) => !origin || item.origin === origin);
          return sendJson(response, 200, { items: items.reverse() });
        }
        if (request.method !== "POST") return sendJson(response, 405, { error: "Solo GET o POST" });
        const body = JSON.parse(await readBody(request)) as Record<string, unknown>;
        if (body.borrar) {
          writeItems(readItems().filter((item) => item.id !== body.borrar));
          return sendJson(response, 200, { deleted: true });
        }
        const kind = String(body.kind ?? "");
        const title = field(body.title, 200);
        const origin = field(body.origin, 200);
        if (!KINDS.has(kind) || !title || !origin) return sendJson(response, 400, { error: "Falta tipo, título u origen" });
        const item: HistoryItem = {
          id: `h-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
          kind,
          title,
          text: field(body.text, MAX_TEXT_CHARS),
          previewUrl: field(body.previewUrl),
          link: field(body.link),
          meta: field(body.meta, 200),
          origin,
          url: field(body.url) ?? origin,
          at: Date.now(),
        };
        // The same thing copied (or sent) again moves up instead of showing twice.
        const isRepeat = (previous: HistoryItem) =>
          previous.origin === item.origin && previous.kind === item.kind && previous.title === item.title && previous.text === item.text && previous.previewUrl === item.previewUrl;
        writeItems([...readItems().filter((previous) => !isRepeat(previous)), item]);
        sendJson(response, 201, item);
      } catch (error) {
        sendJson(response, 500, { error: error instanceof Error ? error.message : String(error) });
      }
    });
  },
});
