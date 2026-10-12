// Copia el estudio de gradientes (repo josbert2/gradientes, privado) a src/vendor/gradientes.
// La vista Fluent lo monta desde ahí. Uso: node scripts/sync-gradientes.mjs [ruta del repo]
import { cpSync, existsSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { execSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { join, resolve } from "node:path";

const here = fileURLToPath(new URL("..", import.meta.url));
const repo = resolve(process.argv[2] ?? join(here, "../../../gradientes"));
const source = join(repo, "src");
const target = join(here, "src/vendor/gradientes");

if (!existsSync(join(source, "embed.tsx"))) {
  console.error(`No encuentro ${source}/embed.tsx. Pasa la ruta del repo gradientes como argumento.`);
  process.exit(1);
}

rmSync(target, { recursive: true, force: true });
// Sin el arranque de la app suelta ni la autoprueba de desarrollo.
cpSync(source, target, {
  recursive: true,
  filter: (path) => !path.endsWith("/main.tsx") && !/[/\\]dev([/\\]|$)/.test(path),
});
// El código del estudio no sigue el tsconfig estricto de Workspaces (se verifica en su propio repo).
const markNoCheck = (dir) => {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) markNoCheck(path);
    else if (/\.tsx?$/.test(name)) writeFileSync(path, `// @ts-nocheck\n${readFileSync(path, "utf8")}`);
  }
};
markNoCheck(target);
const commit = execSync("git rev-parse --short HEAD", { cwd: repo }).toString().trim();
writeFileSync(
  join(target, "VENDORED.md"),
  `Copia de josbert2/gradientes (src) en el commit ${commit}.\nNo editar aquí: cambiar en el repo y volver a correr \`node scripts/sync-gradientes.mjs\`.\n`,
);
console.log(`src/vendor/gradientes actualizado desde ${repo} (${commit})`);
