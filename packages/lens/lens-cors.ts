import type { Plugin } from "vite";

const LENS_API_PREFIX = "/__react-scan";
const LOCAL_ORIGIN_PATTERN = /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/;
const NO_CONTENT_STATUS = 204;

// Other local apps (relay/Wasin on :3010) call these endpoints from the browser, so the lens server answers them cross-origin.
export const lensCors = (): Plugin => ({
  name: "react-scan-lens-cors",
  apply: "serve",
  configureServer: (server) => {
    server.middlewares.use(LENS_API_PREFIX, (request, response, next) => {
      const requestOrigin = request.headers.origin;
      if (requestOrigin && LOCAL_ORIGIN_PATTERN.test(requestOrigin)) {
        response.setHeader("Access-Control-Allow-Origin", requestOrigin);
        response.setHeader("Vary", "Origin");
        response.setHeader("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
        response.setHeader("Access-Control-Allow-Headers", "Content-Type");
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
