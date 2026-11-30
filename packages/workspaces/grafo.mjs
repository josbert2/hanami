// Grafo del proyecto con Graphify (github.com/safishamsi/graphify, pip «graphifyy»): el código del workspace como un
// grafo de módulos, funciones y cómo se conectan, agrupado en comunidades. «update» lo arma sin IA (lee el AST) y
// «label» le pone nombre a cada grupo con Claude (el CLI de la cuenta activa). Todo queda en <proyecto>/graphify-out/
// (graph.html, graph.json, GRAPH_REPORT.md), que se excluye de git sin tocar el .gitignore.
import { execFile } from "node:child_process";
import { appendFileSync, existsSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

const GRAPHIFY_CANDIDATES = [join(homedir(), ".local", "share", "graphify-venv", "bin", "graphify"), join(homedir(), ".local", "bin", "graphify")];
const OUT_DIRECTORY = "graphify-out";
const UPDATE_TIMEOUT_MS = 10 * 60 * 1000;
const LABEL_TIMEOUT_MS = 15 * 60 * 1000;
const OUTPUT_TAIL_CHARS = 1500;

export class GrafoError extends Error {}

const graphifyBin = () => GRAPHIFY_CANDIDATES.find((candidate) => existsSync(candidate)) ?? null;
const outPath = (workspace, file) => join(workspace.path, OUT_DIRECTORY, file);

// Workspaces whose graph is being built right now, with what it's doing.
const building = new Map();

export const grafoState = (workspace) => {
  const graphPath = outPath(workspace, "graph.json");
  const exists = existsSync(graphPath);
  let stats = null;
  if (exists) {
    try {
      const graph = JSON.parse(readFileSync(graphPath, "utf8"));
      const nodes = graph.nodes ?? [];
      stats = { nodes: nodes.length, edges: (graph.links ?? graph.edges ?? []).length, communities: new Set(nodes.map((node) => node.community).filter((community) => community !== undefined)).size };
    } catch {}
  }
  const reportPath = outPath(workspace, "GRAPH_REPORT.md");
  return {
    installed: Boolean(graphifyBin()),
    exists,
    builtAt: exists ? statSync(graphPath).mtimeMs : null,
    stats,
    report: existsSync(reportPath) ? readFileSync(reportPath, "utf8") : "",
    building: building.get(workspace.id) ?? null,
  };
};

export const grafoHtml = (workspace) => {
  const htmlPath = outPath(workspace, "graph.html");
  if (!existsSync(htmlPath)) throw new GrafoError("Este proyecto todavía no tiene grafo");
  return readFileSync(htmlPath, "utf8");
};

// What Graphify reads besides .gitignore: agent folders, compose files and lockfiles are noise in a map of the code
// (in Sinapsa, .claude/ alone was a quarter of the nodes), and so is compiled output that a repo commits (in erp,
// public/build_new and public/js were 45% of the nodes, grouped under minified names like «$_» or «zb»).
const IGNORE_HEADER = "# Lo que el grafo del proyecto (Graphify) no lee. Lo creó Workspaces; edítalo a gusto.";
const DEFAULT_IGNORE = [
  IGNORE_HEADER,
  ".claude/",
  ".codex/",
  ".agents/",
  ".workspaces/",
  ".cursor/",
  ".github/",
  ".gemini/",
  ".trae/",
  ".windsurf/",
  ".kiro/",
  ".qwen/",
  ".opencode/",
  "graphify-out/",
  "public/build*/",
  "public/js/",
  "public/css/",
  "dist/",
  "build/",
  ".next/",
  ".nuxt/",
  ".output/",
  "out/",
  "coverage/",
  "vendor/",
  "node_modules/",
  "storage/",
  "*.min.js",
  "*.min.css",
  "*.map",
  "docker-compose*.yml",
  "docker-compose*.yaml",
  "*.lock",
  "package-lock.json",
  "pnpm-lock.yaml",
  "yarn.lock",
  "composer.lock",
  "",
].join("\n");

// One Workspaces wrote (it starts with IGNORE_HEADER) also gets the lines added since; one the project made is left alone.
const writeDefaultIgnore = (workspace) => {
  const ignorePath = join(workspace.path, ".graphifyignore");
  if (!existsSync(ignorePath)) return writeFileSync(ignorePath, DEFAULT_IGNORE);
  const current = readFileSync(ignorePath, "utf8");
  if (!current.startsWith(IGNORE_HEADER)) return;
  const lines = new Set(current.split("\n").map((line) => line.trim()));
  const missing = DEFAULT_IGNORE.split("\n").filter((line) => line && !lines.has(line));
  if (missing.length) appendFileSync(ignorePath, `${current.endsWith("\n") ? "" : "\n"}${missing.join("\n")}\n`);
};

// The graph without what only Graphify uses: what the view draws (graph.json weighs megabytes).
export const grafoDatos = (workspace) => {
  const graphPath = outPath(workspace, "graph.json");
  if (!existsSync(graphPath)) throw new GrafoError("Este proyecto todavía no tiene grafo");
  const graph = JSON.parse(readFileSync(graphPath, "utf8"));
  const nodes = (graph.nodes ?? []).map((node) => ({
    id: node.id,
    label: node.label ?? node.id,
    group: node.community ?? -1,
    groupName: node.community_name ?? null,
    file: node.source_file || null,
    line: node.source_location || null,
    type: node.file_type ?? null,
  }));
  const known = new Set(nodes.map((node) => node.id));
  const links = (graph.links ?? graph.edges ?? []).filter((link) => known.has(link.source) && known.has(link.target) && link.source !== link.target).map((link) => ({ source: link.source, target: link.target, relation: link.relation ?? null }));
  return { nodes, links, builtAt: statSync(graphPath).mtimeMs };
};

// Out of git without touching the repo's files: .git/info/exclude is local to this clone.
const excludeFromGit = (workspace) => {
  const exclude = join(workspace.path, ".git", "info", "exclude");
  if (!existsSync(join(workspace.path, ".git", "info"))) return;
  const current = existsSync(exclude) ? readFileSync(exclude, "utf8") : "";
  const missing = [`${OUT_DIRECTORY}/`, ".graphifyignore"].filter((entry) => !current.split("\n").some((line) => line.trim() === entry));
  if (missing.length) appendFileSync(exclude, `${current && !current.endsWith("\n") ? "\n" : ""}${missing.join("\n")}\n`);
};

const graphify = (args, { cwd, env, timeout }) =>
  new Promise((resolvePromise, reject) => {
    execFile(graphifyBin(), args, { cwd, env, timeout, maxBuffer: 16 * 1024 * 1024 }, (error, stdout, stderr) => {
      const output = `${stdout}${stderr}`.trim();
      if (error) reject(new GrafoError(`Graphify falló: ${output.slice(-OUTPUT_TAIL_CHARS) || error.message}`));
      else resolvePromise(output);
    });
  });

// Builds (or refreshes) the graph and, with `label`, names its groups with Claude. Runs in the background: `onChange`
// fires when it starts and ends so the view refreshes.
export const buildGrafo = (workspace, { label = false, env = process.env, onChange = () => {} } = {}) => {
  if (!graphifyBin()) throw new GrafoError("Graphify no está instalado: python3 -m venv ~/.local/share/graphify-venv && ~/.local/share/graphify-venv/bin/pip install graphifyy");
  if (building.has(workspace.id)) throw new GrafoError("Ya se está armando el grafo de este proyecto");
  // The claude CLI lives in ~/.local/bin, which the server's PATH may not have.
  const runEnv = { ...env, PATH: `${join(homedir(), ".local", "bin")}:${env.PATH ?? ""}` };
  building.set(workspace.id, { step: "Leyendo el código", label, startedAt: Date.now() });
  onChange();
  void (async () => {
    let error = null;
    try {
      excludeFromGit(workspace);
      writeDefaultIgnore(workspace);
      // --force: a rebuild after deleting code may have fewer nodes, and that's what we want to see.
      await graphify(["update", ".", "--force"], { cwd: workspace.path, env: runEnv, timeout: UPDATE_TIMEOUT_MS });
      if (label) {
        building.set(workspace.id, { step: "Claude le pone nombre a los grupos", label, startedAt: building.get(workspace.id).startedAt });
        onChange();
        await graphify(["label", ".", "--backend=claude-cli"], { cwd: workspace.path, env: runEnv, timeout: LABEL_TIMEOUT_MS });
      }
    } catch (caught) {
      error = caught instanceof Error ? caught.message : String(caught);
      console.error(`Grafo (${workspace.name}):`, error);
    }
    building.delete(workspace.id);
    onChange(error);
  })();
};
