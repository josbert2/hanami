import { randomUUID } from "node:crypto";
import type { IncomingMessage, ServerResponse } from "node:http";
import type { Plugin } from "vite";

const PERMISSIONS_ENDPOINT = "/__react-scan/permisos";
const NOT_FOUND_STATUS = 404;
const BAD_REQUEST_STATUS = 400;
// An island that polled this recently is open somewhere; without one, the hook should not make Claude wait.
const ISLAND_ALIVE_MS = 6000;
const LONG_POLL_MS = 20000;
const REQUEST_LIFETIME_MS = 10 * 60 * 1000;

export type PermissionDecision = "allow" | "deny" | "always";

interface PermissionRequest {
  id: string;
  sesion: string;
  carpeta: string;
  herramienta: string;
  detalle: string;
  creadoEn: number;
  decision: PermissionDecision | null;
}

const readBody = (request: IncomingMessage) =>
  new Promise<string>((resolve) => {
    let body = "";
    request.on("data", (chunk: Buffer) => {
      body += chunk.toString("utf8");
    });
    request.on("end", () => resolve(body));
  });

const sendJson = (response: ServerResponse, data: unknown, status = 200) => {
  response.statusCode = status;
  response.setHeader("Content-Type", "application/json");
  response.setHeader("Cache-Control", "no-store");
  response.end(JSON.stringify(data));
};

// Broker between Claude Code's PermissionRequest hook (tools/claude/lens-permission.mjs) and the lens island:
// the hook files a request and waits; the island lists them and answers.
export const permissionRequests = (): Plugin => ({
  name: "react-scan-lens-permission-requests",
  apply: "serve",
  configureServer: (server) => {
    const requests = new Map<string, PermissionRequest>();
    const waiters = new Map<string, Array<(decision: PermissionDecision | null) => void>>();
    let islandSeenAt = 0;

    const forgetOld = () => {
      for (const [id, permissionRequest] of requests) {
        if (Date.now() - permissionRequest.creadoEn > REQUEST_LIFETIME_MS) requests.delete(id);
      }
    };

    server.middlewares.use(PERMISSIONS_ENDPOINT, async (request, response) => {
      forgetOld();
      const [id, action] = (request.url ?? "/").split("?")[0].split("/").filter(Boolean);

      // The island: list what waits for an answer (and say it's open).
      if (request.method === "GET" && !id) {
        islandSeenAt = Date.now();
        const pending = [...requests.values()].filter((permissionRequest) => !permissionRequest.decision);
        return sendJson(response, { pendientes: pending });
      }

      // The hook: is an island open to answer?
      if (request.method === "GET" && id === "isla") {
        return sendJson(response, { abierta: Date.now() - islandSeenAt < ISLAND_ALIVE_MS });
      }

      // The hook: file a request.
      if (request.method === "POST" && !id) {
        try {
          const body = JSON.parse(await readBody(request)) as Partial<PermissionRequest>;
          const permissionRequest: PermissionRequest = {
            id: randomUUID(),
            sesion: String(body.sesion ?? ""),
            carpeta: String(body.carpeta ?? ""),
            herramienta: String(body.herramienta ?? ""),
            detalle: String(body.detalle ?? ""),
            creadoEn: Date.now(),
            decision: null,
          };
          requests.set(permissionRequest.id, permissionRequest);
          return sendJson(response, { id: permissionRequest.id });
        } catch {
          return sendJson(response, { error: "JSON inválido" }, BAD_REQUEST_STATUS);
        }
      }

      const permissionRequest = id ? requests.get(id) : undefined;
      if (!permissionRequest) return sendJson(response, { error: "No existe" }, NOT_FOUND_STATUS);

      // The hook: wait for the answer (long poll); null means "nothing yet, ask again".
      if (request.method === "GET" && action === "espera") {
        if (permissionRequest.decision) return sendJson(response, { decision: permissionRequest.decision });
        const decision = await new Promise<PermissionDecision | null>((resolve) => {
          const timeoutId = setTimeout(() => resolve(null), LONG_POLL_MS);
          const settle = (value: PermissionDecision | null) => {
            clearTimeout(timeoutId);
            resolve(value);
          };
          waiters.set(permissionRequest.id, [...(waiters.get(permissionRequest.id) ?? []), settle]);
          request.on("close", () => settle(null));
        });
        return sendJson(response, { decision });
      }

      // The hook gave up (the terminal took over): drop it from the island.
      if (request.method === "DELETE") {
        requests.delete(permissionRequest.id);
        return sendJson(response, { ok: true });
      }

      // The island: answer.
      if (request.method === "POST") {
        const body = JSON.parse((await readBody(request)) || "{}") as { decision?: string };
        if (body.decision !== "allow" && body.decision !== "deny" && body.decision !== "always") {
          return sendJson(response, { error: "Decisión inválida" }, BAD_REQUEST_STATUS);
        }
        permissionRequest.decision = body.decision;
        for (const settle of waiters.get(permissionRequest.id) ?? []) settle(body.decision);
        waiters.delete(permissionRequest.id);
        return sendJson(response, { ok: true });
      }

      return sendJson(response, { error: "Método no soportado" }, BAD_REQUEST_STATUS);
    });
  },
});
