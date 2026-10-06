// Same screen in the legacy UI (4360) and the new one (5180): one capture each and the percentage of pixels that differ.
//   node scripts/compare-screens.mjs [ruta-nueva] [ruta-legacy] [ancho] [alto]
//   CLIP=x,y,ancho,alto compara solo esa zona (por ejemplo el rail: CLIP=0,0,64,900).
//   STORAGE='{"clave":"valor"}' precarga localStorage en las dos (por ejemplo el workspace abierto).
// The test browser never writes preferences or sessions: those requests are answered here and never reach the server.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import pixelmatch from "pixelmatch";
import { PNG } from "pngjs";

const PLAYWRIGHT = process.env.PLAYWRIGHT_CORE ?? new URL("../../mobile-lab/node_modules/playwright-core/index.mjs", import.meta.url).pathname;
const BROWSER = process.env.CHROME_PATH ?? join(homedir(), ".cache/ms-playwright/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell");
const OUTPUT_DIRECTORY = new URL("../.screens/", import.meta.url).pathname;
const [nextPath = "/", legacyPath = nextPath, width = "1440", height = "900"] = process.argv.slice(2);
const [clipX, clipY, clipWidth, clipHeight] = (process.env.CLIP ?? "").split(",").map(Number);
const clip = process.env.CLIP ? { x: clipX, y: clipY, width: clipWidth, height: clipHeight } : undefined;

const { chromium } = await import(PLAYWRIGHT);
const browser = await chromium.launch({ executablePath: BROWSER });
mkdirSync(OUTPUT_DIRECTORY, { recursive: true });

const capture = async (baseUrl, path, name) => {
  const page = await browser.newPage({ viewport: { width: Number(width), height: Number(height) } });
  await page.route("**/api/prefs*", (route) => (route.request().method() === "GET" ? route.continue() : route.fulfill({ status: 200, body: "{}" })));
  await page.route("**/api/sync/{login,logout,password}", (route) => route.fulfill({ status: 403, body: '{"error":"bloqueado en pruebas"}' }));
  await page.addInitScript((storage) => {
    localStorage.setItem("lens-ws-prefs-sent-v2", "1");
    localStorage.setItem("lens-ws-prefs-restored", "1");
    for (const [key, value] of Object.entries(storage)) localStorage.setItem(key, value);
  }, JSON.parse(process.env.STORAGE ?? "{}"));
  await page.goto(`${baseUrl}${path}`);
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(1500);
  const file = join(OUTPUT_DIRECTORY, `${name}.png`);
  await page.screenshot({ path: file, animations: "disabled", clip });
  await page.close();
  return file;
};

const legacyFile = await capture("http://127.0.0.1:4360", legacyPath, "legacy");
const nextFile = await capture("http://127.0.0.1:5180", nextPath, "next");
await browser.close();

const legacy = PNG.sync.read(readFileSync(legacyFile));
const next = PNG.sync.read(readFileSync(nextFile));
const diff = new PNG({ width: legacy.width, height: legacy.height });
const differing = pixelmatch(legacy.data, next.data, diff.data, legacy.width, legacy.height, { threshold: 0.1 });
writeFileSync(join(OUTPUT_DIRECTORY, "diff.png"), PNG.sync.write(diff));
console.log(`${((differing / (legacy.width * legacy.height)) * 100).toFixed(2)}% de píxeles distintos · capturas en ${OUTPUT_DIRECTORY}`);
