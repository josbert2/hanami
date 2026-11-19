import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import type { Plugin } from "vite";

const LENS_API_PREFIX = "/__react-scan";
const LOCAL_ORIGIN_PATTERN = /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/;
const NO_CONTENT_STATUS = 204;
// Sites where Mochi Lens was turned on with the extension (Workspaces writes the list).
const LENS_SITES_FILE = join(homedir(), ".config", "react-scan-lens", "lens-sitios.json");
const isLensSite = (origin: string) => {
  try {
    const sites: unknown = JSON.parse(readFileSync(LENS_SITES_FILE, "utf8"));
    return Array.isArray(sites) && sites.includes(origin);
  } catch {
    return false;
  }
};

// Other local apps (relay/Wasin on :3010) call these endpoints from the browser, so the lens server answers them cross-origin.
export const lensCors = (): Plugin => ({
  name: "react-scan-lens-cors",
  apply: "serve",
  configureServer: (server) => {
    server.middlewares.use(LENS_API_PREFIX, (request, response, next) => {
      const requestOrigin = request.headers.origin;
      if (requestOrigin && (LOCAL_ORIGIN_PATTERN.test(requestOrigin) || isLensSite(requestOrigin))) {
        response.setHeader("Access-Control-Allow-Origin", requestOrigin);
        response.setHeader("Vary", "Origin");
        response.setHeader("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
        response.setHeader("Access-Control-Allow-Headers", "Content-Type");
        response.setHeader("Access-Control-Allow-Private-Network", "true");
      }
      if (request.method === "OPTIONS") {
        response.statusCode = NO_CONTENT_STATUS;
        response.end();
        return;
      }
      next();
    });
  },
});
