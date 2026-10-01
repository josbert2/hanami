import { mkdirSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { basename, join } from "node:path";
import type { Plugin } from "vite";

const ATTACHMENT_ENDPOINT = "/__react-scan/adjunto";
const ATTACHMENTS_DIRECTORY = join(homedir(), ".cache", "react-scan-lens", "adjuntos");
const MAX_ATTACHMENT_BYTES = 25 * 1024 * 1024;
const BAD_REQUEST_STATUS = 400;
const TOO_LARGE_STATUS = 413;
const SAFE_NAME_PATTERN = /[^\w.-]+/g;

// Files dropped on the lens island land here, so the request sent to Claude can point at a path it can read.
export const companionAttachments = (): Plugin => ({
  name: "react-scan-lens-companion-attachments",
  apply: "serve",
  configureServer: (server) => {
    server.middlewares.use(ATTACHMENT_ENDPOINT, (request, response) => {
      if (request.method !== "POST") {
        response.statusCode = BAD_REQUEST_STATUS;
        response.end();
        return;
      }
      const requestedName =
        new URL(request.url ?? "", "http://localhost").searchParams.get("nombre") ?? "archivo";
      const safeName =
        basename(requestedName).replace(SAFE_NAME_PATTERN, "-").slice(-120) || "archivo";
      const chunks: Array<Buffer> = [];
      let receivedBytes = 0;
      request.on("data", (chunk: Buffer) => {
        receivedBytes += chunk.length;
        if (receivedBytes <= MAX_ATTACHMENT_BYTES) chunks.push(chunk);
      });
      request.on("end", () => {
        if (receivedBytes > MAX_ATTACHMENT_BYTES) {
          response.statusCode = TOO_LARGE_STATUS;
          response.end();
          return;
        }
        mkdirSync(ATTACHMENTS_DIRECTORY, { recursive: true });
        const savedPath = join(ATTACHMENTS_DIRECTORY, `${Date.now()}-${safeName}`);
        writeFileSync(savedPath, Buffer.concat(chunks));
        response.setHeader("Content-Type", "application/json");
        response.end(JSON.stringify({ ruta: savedPath, nombre: safeName, bytes: receivedBytes }));
      });
    });
  },
});
