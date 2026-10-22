import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const PACKAGE_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SCAN_DIR = path.resolve(PACKAGE_DIR, "..", "scan");
export const CSS_PRO_PAGE_BUNDLE = path.join(PACKAGE_DIR, "css-pro", "dist", "page.js");
const CSS_PRO_PANEL_BUNDLE = path.join(PACKAGE_DIR, "app", "vendor", "css-pro-panel.js");

// esbuild comes with the scan package, which already builds Lens with it.
const { build } = createRequire(path.join(SCAN_DIR, "package.json"))("esbuild");

const sharedOptions = {
  bundle: true,
  logLevel: "warning",
  jsx: "automatic",
  jsxImportSource: "preact",
  nodePaths: [path.join(SCAN_DIR, "node_modules")],
  alias: { "~web": path.join(SCAN_DIR, "src", "web"), "~core": path.join(SCAN_DIR, "src", "core") },
  define: { "process.env.NODE_ENV": '"production"' },
  target: "es2022",
};

// Lens' CSS Pro runs in two halves: the editor logic inside the emulated page and its panel in the lab.
export const buildCssPro = () =>
  Promise.all([
    build({
      ...sharedOptions,
      entryPoints: [path.join(PACKAGE_DIR, "css-pro", "page.ts")],
      outfile: CSS_PRO_PAGE_BUNDLE,
      format: "iife",
    }),
    build({
      ...sharedOptions,
      entryPoints: [path.join(PACKAGE_DIR, "css-pro", "panel.tsx")],
      outfile: CSS_PRO_PANEL_BUNDLE,
      format: "esm",
      loader: { ".css": "text" },
    }),
  ]);
