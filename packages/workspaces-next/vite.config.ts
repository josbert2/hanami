import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, type Connect, type Plugin } from "vite";
import { APP_PORT, DEV_PORT, LEGACY_PROXIED_PATHS, LEGACY_SERVER_URL } from "./src/constants";

const sourceDirectory = fileURLToPath(new URL("./src", import.meta.url));
const legacyUiDirectory = fileURLToPath(new URL("../workspaces/ui", import.meta.url));

// Nala (the desktop cat, ~/root/personal/nala) in the bottom-left corner: her engine is served as-is at /nala/, only
// the folders the corner page needs.
const nalaDirectory = process.env.NALA_DIR ?? path.join(os.homedir(), "root", "personal", "nala");
const NALA_FOLDERS = ["src/renderer/", "assets/", "config/", "node_modules/cuelume/"];
const NALA_TYPES: Record<string, string> = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".wav": "audio/wav", ".mp3": "audio/mpeg", ".ogg": "audio/ogg" };
// The first day together is kept by the desktop app; the page only reads it.
const nalaStateFile = path.join(os.homedir(), ".config", "Nala", "estado.json");
const readNalaSince = () => {
  try {
    return JSON.parse(fs.readFileSync(nalaStateFile, "utf8")).desde ?? null;
  } catch {
    return null;
  }
};
const serveNala: Connect.NextHandleFunction = (request, response, next) => {
  if (request.url?.split("?")[0] === "/juntos.json") {
    response.setHeader("Content-Type", "application/json");
    response.setHeader("Cache-Control", "no-cache");
    return void response.end(JSON.stringify({ desde: readNalaSince() }));
  }
  const relative = path.posix.normalize(decodeURIComponent((request.url ?? "").split("?")[0] ?? "")).replace(/^\/+/, "");
  if (!NALA_FOLDERS.some((folder) => relative.startsWith(folder))) return next();
  const file = path.join(nalaDirectory, relative);
  if (!file.startsWith(nalaDirectory + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) return next();
  response.setHeader("Content-Type", NALA_TYPES[path.extname(file)] ?? "application/octet-stream");
  response.setHeader("Cache-Control", "no-cache");
  fs.createReadStream(file).pipe(response);
};
const nalaPlugin = (): Plugin => ({
  name: "nala-corner",
  configureServer: (server) => void server.middlewares.use("/nala", serveNala),
  configurePreviewServer: (server) => void server.middlewares.use("/nala", serveNala),
});

// Pizarra (Excalidraw): its fonts are served from the package instead of a CDN, at /excalidraw-assets/fonts/… (the
// view sets window.EXCALIDRAW_ASSET_PATH to it), so the whiteboard works offline.
const excalidrawDirectory = path.dirname(fileURLToPath(import.meta.resolve("@excalidraw/excalidraw")));
const FONT_TYPES: Record<string, string> = { ".woff2": "font/woff2", ".woff": "font/woff", ".ttf": "font/ttf" };
const serveExcalidraw: Connect.NextHandleFunction = (request, response, next) => {
  const relative = path.posix.normalize(decodeURIComponent((request.url ?? "").split("?")[0] ?? "")).replace(/^\/+/, "");
  if (!relative.startsWith("fonts/")) return next();
  const file = path.join(excalidrawDirectory, relative);
  if (!file.startsWith(excalidrawDirectory + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) return next();
  response.setHeader("Content-Type", FONT_TYPES[path.extname(file)] ?? "application/octet-stream");
  response.setHeader("Cache-Control", "max-age=604800");
  fs.createReadStream(file).pipe(response);
};
const excalidrawPlugin = (): Plugin => ({
  name: "excalidraw-assets",
  configureServer: (server) => void server.middlewares.use("/excalidraw-assets", serveExcalidraw),
  configurePreviewServer: (server) => void server.middlewares.use("/excalidraw-assets", serveExcalidraw),
});

const legacyProxy = Object.fromEntries(LEGACY_PROXIED_PATHS.map((path) => [path, { target: LEGACY_SERVER_URL }]));

export default defineConfig({
  plugins: [react(), tailwindcss(), nalaPlugin(), excalidrawPlugin()],
  resolve: {
    alias: {
      "@": sourceDirectory,
      "@legacy-ui": legacyUiDirectory,
    },
  },
  // cssTarget explicit: with es2022 alone the CSS minifier kept only -webkit-backdrop-filter (dropping the standard
  // property), so Chrome got no blur anywhere.
  build: { target: "es2022", cssTarget: ["chrome120", "edge120", "firefox120", "safari17"], cssMinify: "esbuild" },
  server: {
    host: "127.0.0.1",
    port: DEV_PORT,
    strictPort: true,
    fs: { allow: [".", legacyUiDirectory] },
    proxy: legacyProxy,
  },
  preview: { host: "127.0.0.1", port: APP_PORT, strictPort: true, proxy: legacyProxy },
});
