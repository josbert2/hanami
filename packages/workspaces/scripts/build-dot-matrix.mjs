// Rebuilds ui/vendor/dot-matrix.js from the lens's loaders: node scripts/build-dot-matrix.mjs
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

// esbuild and preact come from the lens package, which already depends on them.
const { build } = createRequire(new URL("../../scan/package.json", import.meta.url))("esbuild");

await build({
  entryPoints: [fileURLToPath(new URL("./dot-matrix-entry.js", import.meta.url))],
  outfile: fileURLToPath(new URL("../ui/vendor/dot-matrix.js", import.meta.url)),
  bundle: true,
  format: "iife",
  minify: true,
  jsx: "automatic",
  jsxImportSource: "preact",
  target: "es2020",
  nodePaths: [fileURLToPath(new URL("../../scan/node_modules", import.meta.url))],
});
console.log("ui/vendor/dot-matrix.js listo");
