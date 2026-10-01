import { existsSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import type { Plugin } from "vite";

const COMPANION_ENDPOINT = "/__react-scan/companion.mjs";
const COMPANION_FILE = join(homedir(), ".config", "react-scan-lens", "companion.mjs");
const NOT_FOUND_STATUS = 404;

// The lens island can show a character you keep on your own machine instead of Iris: an ES module exporting a
// `BotEngine` class (setState, update(dt), draw(context, width, height), lookX/lookY). It never lives in this repo.
export const localCompanion = (): Plugin => ({
  name: "react-scan-lens-local-companion",
  apply: "serve",
  configureServer: (server) => {
    server.middlewares.use(COMPANION_ENDPOINT, (_request, response) => {
      if (!existsSync(COMPANION_FILE)) {
        response.statusCode = NOT_FOUND_STATUS;
        response.end();
        return;
      }
      response.setHeader("Content-Type", "text/javascript; charset=utf-8");
      response.setHeader("Cache-Control", "no-store");
      response.end(readFileSync(COMPANION_FILE));
    });
  },
});
