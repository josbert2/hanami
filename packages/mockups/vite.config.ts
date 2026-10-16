import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// Lens Mockups on 4371: its own app, everything else is Workspaces' API on 4360 (mockups, runs, skills, workspaces).
const WORKSPACES_API = "http://127.0.0.1:4360";

export default defineConfig({
  plugins: [react()],
  server: {
    host: "127.0.0.1",
    port: 4371,
    strictPort: true,
    proxy: { "/api": { target: WORKSPACES_API } },
  },
});
