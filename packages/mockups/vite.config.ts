import react from "@vitejs/plugin-react";
import { homedir } from "node:os";
import { join } from "node:path";
import { defineConfig } from "vite";

// Lens Mockups on 4371: its own app, everything else is Workspaces' API on 4360 (mockups, runs, skills, workspaces).
const WORKSPACES_API = "http://127.0.0.1:4360";
// React mockups (mockup.tsx) and the per-workspace component catalog live outside the repo; this server compiles them
// with hot reload for the pages Workspaces serves (src/render/mount.tsx).
const AGENTATION_DIRECTORY = join(homedir(), ".cache", "agentation");

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: { "@catalogo": join(AGENTATION_DIRECTORY, "catalogo") },
    // Files outside the repo have no node_modules: React always comes from here, so there is one copy of it.
    dedupe: ["react", "react-dom"],
  },
  server: {
    host: "127.0.0.1",
    port: 4371,
    strictPort: true,
    fs: { allow: [join(import.meta.dirname, "..", ".."), AGENTATION_DIRECTORY] },
    proxy: { "/api": { target: WORKSPACES_API } },
  },
});
