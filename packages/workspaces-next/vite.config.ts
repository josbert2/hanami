import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { APP_PORT, DEV_PORT, LEGACY_PROXIED_PATHS, LEGACY_SERVER_URL } from "./src/constants";

const sourceDirectory = fileURLToPath(new URL("./src", import.meta.url));
const legacyUiDirectory = fileURLToPath(new URL("../workspaces/ui", import.meta.url));

const legacyProxy = Object.fromEntries(LEGACY_PROXIED_PATHS.map((path) => [path, { target: LEGACY_SERVER_URL }]));

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      "@": sourceDirectory,
      "@legacy-ui": legacyUiDirectory,
    },
  },
  build: { target: "es2022" },
  server: {
    host: "127.0.0.1",
    port: DEV_PORT,
    strictPort: true,
    fs: { allow: [".", legacyUiDirectory] },
    proxy: legacyProxy,
  },
  preview: { host: "127.0.0.1", port: APP_PORT, strictPort: true, proxy: legacyProxy },
});
