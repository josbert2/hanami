import { existsSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { basename, join } from "node:path";
import type { Plugin } from "vite";

const COMPANION_ENDPOINT = "/__react-scan/companion.mjs";
const COMPANION_DIRECTORY = join(homedir(), ".config", "react-scan-lens");
const COMPANION_FILE = join(COMPANION_DIRECTORY, "companion.mjs");
const COMPANION_SOUNDS_ENDPOINT = "/__react-scan/companion-sounds";
const COMPANION_SOUNDS_DIRECTORY = join(COMPANION_DIRECTORY, "companion-sounds");
const SOUND_FILE_PATTERN = /^[a-z0-9-]+\.wav$/i;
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
    // Its sounds, if it has any, sit next to it; only plain .wav names, so nothing outside that folder is readable.
    server.middlewares.use(COMPANION_SOUNDS_ENDPOINT, (request, response) => {
      const soundName = basename(decodeURIComponent((request.url ?? "").split("?")[0]));
      const soundPath = join(COMPANION_SOUNDS_DIRECTORY, soundName);
      if (!SOUND_FILE_PATTERN.test(soundName) || !existsSync(soundPath)) {
        response.statusCode = NOT_FOUND_STATUS;
        response.end();
        return;
      }
      response.setHeader("Content-Type", "audio/wav");
      response.setHeader("Cache-Control", "max-age=3600");
      response.end(readFileSync(soundPath));
    });
  },
});
