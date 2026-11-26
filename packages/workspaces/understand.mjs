// The interactive map of a workspace's code, by the Understand-Anything plugin (MIT, Egonex-AI): its /understand skill
// writes <project>/.ua/knowledge-graph.json (files, functions, layers, a guided tour) and /understand-diff a
// diff-overlay.json with what a change touches. Here: whether a workspace has one, the prompts for the sessions that make
// them, and the plugin's own read-only dashboard, served per workspace on 127.0.0.1 for the Conocimiento view to embed.

import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

const PLUGIN_CACHE = join(homedir(), ".claude", "plugins", "cache", "understand-anything", "understand-anything");
const DATA_DIRS = [".understand-anything", ".ua"];
const START_TIMEOUT_MS = 15_000;
const SKILL = "understand-anything:understand";
const DIFF_SKILL = "understand-anything:understand-diff";

export class UnderstandError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const versionKey = (version) => version.split(".").map((part) => part.padStart(6, "0")).join(".");

/** The installed plugin's newest version folder, or null when it is not installed. */
const pluginRoot = () => {
  if (!existsSync(PLUGIN_CACHE)) return null;
  const versions = readdirSync(PLUGIN_CACHE).filter((name) => /^\d+\.\d+\.\d+/.test(name)).sort((first, second) => versionKey(second).localeCompare(versionKey(first)));
  return versions.length ? join(PLUGIN_CACHE, versions[0]) : null;
};

const dataDirOf = (workspace) => DATA_DIRS.map((name) => join(workspace.path, name)).find((dir) => existsSync(join(dir, "knowledge-graph.json"))) ?? null;

const readJson = (file) => {
  try {
    return JSON.parse(readFileSync(file, "utf8"));
  } catch {
    return null;
  }
};

/** Whether the workspace has a map yet, and a few numbers about it. */
export const mapStatus = (workspace) => {
  const root = pluginRoot();
  const dir = dataDirOf(workspace);
  if (!dir) return { installed: Boolean(root), exists: false };
  const graph = readJson(join(dir, "knowledge-graph.json"));
  const nodes = graph?.nodes ?? [];
  return {
    installed: Boolean(root),
    exists: true,
    analyzedAt: graph?.project?.analyzedAt ?? statSync(join(dir, "knowledge-graph.json")).mtime.toISOString(),
    commit: graph?.project?.gitCommitHash ?? null,
    files: nodes.filter((node) => node.type === "file").length,
    nodes: nodes.length,
    edges: (graph?.edges ?? []).length,
    layers: (graph?.layers ?? []).length,
    languages: graph?.project?.languages ?? [],
    hasDiff: existsSync(join(dir, "diff-overlay.json")),
  };
};

/** The step «Mandar a Conocimiento» adds before the articles: make or update the map. */
export const understandStep = (workspace) =>
  `Mapa del código: usa la skill ${SKILL} con los argumentos «${workspace.path} --language es» (si ya hay .ua/knowledge-graph.json la actualiza solo con lo que cambió). Es largo: avanza fase por fase sin preguntarme. Lo que aprendas del mapa (capas, flujos, tour) úsalo también para los artículos.`;

export const understandDiffPrompt = (workspace) =>
  `Usa la skill ${DIFF_SKILL} en este workspace (${workspace.path}) sobre los cambios actuales (sin commitear, o los de esta rama contra la principal). Escribe el diff-overlay.json para el mapa y responde en español, corto: qué cambió, qué partes del proyecto toca y los riesgos.`;

// One dashboard per workspace, alive while Workspaces runs.
const viewers = new Map();

const startViewer = (workspace) =>
  new Promise((resolve, reject) => {
    const root = pluginRoot();
    if (!root) return reject(new UnderstandError(409, "El plugin Understand-Anything no está instalado"));
    const script = join(root, "packages", "viewer", "bin", "viewer.mjs");
    if (!existsSync(join(root, "packages", "viewer", "dist"))) return reject(new UnderstandError(409, `Falta compilar el visor: cd ${join(root, "packages", "viewer")} && node build.mjs`));
    const token = randomBytes(16).toString("hex");
    const child = spawn(process.execPath, [script, workspace.path, "--port", "0", "--no-open"], { env: { ...process.env, UNDERSTAND_ACCESS_TOKEN: token }, stdio: ["ignore", "pipe", "pipe"] });
    let output = "";
    const timer = setTimeout(() => {
      child.kill();
      reject(new UnderstandError(504, "El visor del mapa no arrancó"));
    }, START_TIMEOUT_MS);
    const onData = (chunk) => {
      output += chunk;
      const url = /http:\/\/127\.0\.0\.1:\d+\/\?token=[0-9a-f]+/.exec(output)?.[0];
      if (!url) return;
      clearTimeout(timer);
      const entry = { child, url };
      viewers.set(workspace.id, entry);
      child.once("exit", () => {
        if (viewers.get(workspace.id) === entry) viewers.delete(workspace.id);
      });
      resolve(url);
    };
    child.stdout.on("data", onData);
    child.stderr.on("data", (chunk) => (output += chunk));
    child.once("exit", (code) => {
      clearTimeout(timer);
      reject(new UnderstandError(500, output.trim().split("\n").pop() || `El visor terminó (${code})`));
    });
  });

/** The dashboard URL for a workspace's map, starting its viewer the first time. */
export const openMap = async (workspace) => {
  if (!dataDirOf(workspace)) throw new UnderstandError(404, "Este workspace todavía no tiene mapa: mándalo a Conocimiento");
  const running = viewers.get(workspace.id);
  if (running && running.child.exitCode === null) return running.url;
  return startViewer(workspace);
};

/** Restarts a workspace's viewer, so it serves the graph a session just rewrote. */
export const closeMap = (workspaceId) => {
  viewers.get(workspaceId)?.child.kill();
  viewers.delete(workspaceId);
};

export const closeAllMaps = () => {
  for (const { child } of viewers.values()) child.kill();
  viewers.clear();
};

process.once("exit", closeAllMaps);
