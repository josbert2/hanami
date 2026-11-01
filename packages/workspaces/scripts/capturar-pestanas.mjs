// Saca una captura de cada pestaña guardada que no tiene imagen (la página no trae og:image) y la deja como su
// imagen de tarjeta. Las capturas quedan en workspaces/capturas-pestanas/ (fuera de git) y se sirven por
// /api/local/, así no hace falta reiniciar el servidor. Con --todas también rehace las que ya tienen imagen.
// Uso: node scripts/capturar-pestanas.mjs [--todas] [--solo <id>] [--espera <ms>]  (espera: para páginas con intro larga)
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const OUT = join(HERE, "..", "capturas-pestanas");
const TABS_FILE = join(homedir(), ".config", "react-scan-lens", "tabs.json");
const PLAYWRIGHT = process.env.PLAYWRIGHT_CORE ?? join(HERE, "..", "..", "mobile-lab", "node_modules", "playwright-core", "index.mjs");
const BROWSER = process.env.CHROME_PATH ?? `${homedir()}/.cache/ms-playwright/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell`;
const A_LA_VEZ = 3;

const args = process.argv.slice(2);
const todas = args.includes("--todas");
const solo = args.includes("--solo") ? args[args.indexOf("--solo") + 1] : null;
const espera = args.includes("--espera") ? Number(args[args.indexOf("--espera") + 1]) : 1500;

const leer = () => JSON.parse(readFileSync(TABS_FILE, "utf8"));
// el servidor también escribe este archivo: se relee justo antes de guardar y solo se toca el campo image
const guardarImagen = (id, image) => {
  const tabs = leer();
  const tab = tabs.find((t) => t.id === id);
  if (!tab) return;
  tab.image = image;
  tab.updatedAt = Date.now();
  const temporal = `${TABS_FILE}.${process.pid}.tmp`;
  writeFileSync(temporal, `${JSON.stringify(tabs, null, 2)}\n`);
  renameSync(temporal, TABS_FILE);
};

const pendientes = leer().filter((t) => (solo ? t.id === solo : todas || !t.image) && /^https?:/.test(t.url));
if (!pendientes.length) {
  console.log("No hay pestañas sin imagen.");
  process.exit(0);
}
mkdirSync(OUT, { recursive: true });
console.log(`Capturando ${pendientes.length} pestañas…`);

const { chromium } = await import(PLAYWRIGHT);
const browser = await chromium.launch({ executablePath: BROWSER });
const contexto = await browser.newContext({
  viewport: { width: 1280, height: 720 },
  deviceScaleFactor: 1,
  colorScheme: "dark",
  userAgent: "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36",
});

let hechas = 0, fallidas = 0;
const cola = [...pendientes];
const trabajar = async () => {
  while (cola.length) {
    const tab = cola.shift();
    const page = await contexto.newPage();
    const archivo = join(OUT, `${tab.id}.jpg`);
    try {
      await page.goto(tab.url, { waitUntil: "domcontentloaded", timeout: 25000 });
      // que carguen fuentes, imágenes y las animaciones de entrada; si la red nunca se calma, igual se saca
      await page.waitForLoadState("networkidle", { timeout: 8000 }).catch(() => {});
      await page.waitForTimeout(espera);
      await page.screenshot({ path: archivo, type: "jpeg", quality: 80 });
      guardarImagen(tab.id, `/api/local${archivo}`);
      hechas++;
      console.log(`  ok  ${tab.id}  ${tab.url}`);
    } catch (error) {
      fallidas++;
      console.log(`  --  ${tab.id}  ${tab.url}  (${String(error.message).split("\n")[0]})`);
    } finally {
      await page.close().catch(() => {});
    }
  }
};
await Promise.all(Array.from({ length: A_LA_VEZ }, trabajar));
await browser.close();
console.log(`Listo: ${hechas} capturas, ${fallidas} sin poder abrir. Recarga la pantalla de pestañas para verlas.`);
if (existsSync(OUT)) console.log(`Carpeta: ${OUT}`);
