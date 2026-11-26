// Base de conocimiento (como supabase.com/kb, pero para Workspaces y sus agentes): artículos en Markdown en
// ~/.local/share/lens-workspaces/kb/<slug>.md, cada uno con su cabecera (título, tipo, etiquetas, workspace, fecha).
// Tipos: guía, problema (síntoma → causa → arreglo), pregunta y migración. llms.txt es el índice que leen los agentes.
import { understandStep } from "./understand.mjs";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

export const KB_DIRECTORY = join(homedir(), ".local", "share", "lens-workspaces", "kb");
export const KB_TYPES = ["guia", "problema", "pregunta", "migracion"];
const TYPE_LABELS = { guia: "Guías", problema: "Problemas resueltos", pregunta: "Preguntas frecuentes", migracion: "Migraciones" };
const SLUG = /^[a-z0-9][a-z0-9-]{0,79}$/;
// Áreas para separar la base por tema (sub-bases): las sugeridas; se acepta cualquier otra corta.
export const KB_AREAS = ["diseno", "frontend", "backend", "infra", "tecnico", "producto"];
const areaOf = (value) => slugify(String(value ?? "")).slice(0, 24).replace(/^articulo$/, "");

export class KbError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const slugify = (text) =>
  String(text)
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60) || "articulo";

// The header is a few "key: value" lines between ---, so the file stays readable (and editable) by hand.
const parse = (slug, text) => {
  const match = /^---\n([\s\S]*?)\n---\n?/.exec(text);
  const meta = {};
  for (const line of (match?.[1] ?? "").split("\n")) {
    const at = line.indexOf(":");
    if (at > 0) meta[line.slice(0, at).trim()] = line.slice(at + 1).trim();
  }
  const body = match ? text.slice(match[0].length) : text;
  return {
    slug,
    title: meta.title || slug,
    type: KB_TYPES.includes(meta.type) ? meta.type : "guia",
    tags: (meta.tags ?? "").split(",").map((tag) => tag.trim()).filter(Boolean),
    workspace: meta.workspace || "",
    area: meta.area ? areaOf(meta.area) : "",
    source: meta.source || "",
    updated: meta.updated || "",
    body: body.trim(),
  };
};

const serialize = (article) =>
  [
    "---",
    `title: ${article.title.replace(/\n/g, " ")}`,
    `type: ${article.type}`,
    article.tags.length ? `tags: ${article.tags.join(", ")}` : "",
    article.workspace ? `workspace: ${article.workspace}` : "",
    article.area ? `area: ${article.area}` : "",
    article.source ? `source: ${article.source}` : "",
    `updated: ${article.updated}`,
    "---",
    "",
    article.body.trim(),
    "",
  ]
    .filter((line, index) => line !== "" || index > 7)
    .join("\n");

// The first real line of the body, for the list and llms.txt; a solved problem shows its fix instead.
const summaryOf = (body) =>
  ((/## Arreglo\s*\n+([^\n]+)/.exec(body)?.[1] ? `Arreglo: ${/## Arreglo\s*\n+([^\n]+)/.exec(body)[1]}` : null) ?? body.split("\n").find((line) => line.trim() && !line.startsWith("#")) ?? "")
    .replace(/[*_`>#]/g, "")
    .trim()
    .slice(0, 180);

const fileOf = (slug) => {
  if (!SLUG.test(slug)) throw new KbError(400, "Nombre de artículo inválido");
  return join(KB_DIRECTORY, `${slug}.md`);
};

export const listArticles = () => {
  if (!existsSync(KB_DIRECTORY)) return [];
  return readdirSync(KB_DIRECTORY)
    .filter((name) => name.endsWith(".md") && SLUG.test(name.slice(0, -3)))
    .map((name) => {
      const article = parse(name.slice(0, -3), readFileSync(join(KB_DIRECTORY, name), "utf8"));
      const { body, ...meta } = article;
      return { ...meta, updated: meta.updated || new Date(statSync(join(KB_DIRECTORY, name)).mtimeMs).toISOString(), summary: summaryOf(body), words: body.split(/\s+/).filter(Boolean).length };
    })
    .sort((first, second) => second.updated.localeCompare(first.updated));
};

export const getArticle = (slug) => {
  const file = fileOf(slug);
  if (!existsSync(file)) throw new KbError(404, "Ese artículo no existe");
  return parse(slug, readFileSync(file, "utf8"));
};

export const getArticleMarkdown = (slug) => readFileSync(fileOf(slug), "utf8");

const clean = (input, slug) => {
  const title = String(input.title ?? "").trim().slice(0, 160);
  if (!title) throw new KbError(400, "Ponle un título al artículo");
  return {
    slug,
    title,
    type: KB_TYPES.includes(input.type) ? input.type : "guia",
    tags: (Array.isArray(input.tags) ? input.tags : String(input.tags ?? "").split(",")).map((tag) => String(tag).trim().toLowerCase()).filter(Boolean).slice(0, 12),
    workspace: String(input.workspace ?? "").trim().slice(0, 80),
    area: areaOf(input.area),
    source: String(input.source ?? "").trim().slice(0, 200),
    updated: new Date().toISOString(),
    body: String(input.body ?? "").slice(0, 200_000),
  };
};

export const createArticle = (input) => {
  mkdirSync(KB_DIRECTORY, { recursive: true });
  const base = slugify(input.title ?? "");
  let slug = base;
  for (let copy = 2; existsSync(join(KB_DIRECTORY, `${slug}.md`)); copy += 1) slug = `${base}-${copy}`;
  const article = clean(input, slug);
  writeFileSync(fileOf(slug), serialize(article));
  return article;
};

export const saveArticle = (slug, input) => {
  const file = fileOf(slug);
  if (!existsSync(file)) throw new KbError(404, "Ese artículo no existe");
  const article = clean({ ...parse(slug, readFileSync(file, "utf8")), ...input }, slug);
  writeFileSync(file, serialize(article));
  return article;
};

export const deleteArticle = (slug) => {
  const file = fileOf(slug);
  if (existsSync(file)) rmSync(file);
  return { ok: true };
};

// The index the agents read: every article by type, with its one-line summary and where its Markdown is.
export const llmsTxt = () => {
  const articles = listArticles();
  const sections = KB_TYPES.map((type) => {
    const ofType = articles.filter((article) => article.type === type);
    if (!ofType.length) return "";
    return [`## ${TYPE_LABELS[type]}`, "", ...ofType.map((article) => `- [${article.title}](${article.slug}.md)${article.area ? ` (${article.area})` : ""}${article.summary ? `: ${article.summary}` : ""}`)].join("\n");
  }).filter(Boolean);
  return [
    "# Base de conocimiento de Workspaces",
    "",
    "> Lo que ya se resolvió o se explicó en estos proyectos: guías, problemas resueltos (síntoma → causa → arreglo), preguntas frecuentes y migraciones. Cada artículo es un .md en esta misma carpeta.",
    "",
    ...sections.flatMap((section) => [section, ""]),
  ].join("\n");
};

// Writes llms.txt next to the articles, so an agent can read it from disk without the server.
export const writeLlmsTxt = () => {
  mkdirSync(KB_DIRECTORY, { recursive: true });
  writeFileSync(join(KB_DIRECTORY, "llms.txt"), llmsTxt());
};

// APRENDIDO.md (one "- síntoma → causa → arreglo" per line) into «problema» articles. Each line keeps the same slug
// (a hash of the line), so importing again only adds what's new.
export const importLearned = (files) => {
  mkdirSync(KB_DIRECTORY, { recursive: true });
  let added = 0;
  for (const { path, workspace } of files) {
    if (!existsSync(path)) continue;
    for (const line of readFileSync(path, "utf8").split("\n")) {
      const parts = line.replace(/^\s*-\s*/, "").split(/\s*→\s*/);
      if (!line.trim().startsWith("-") || parts.length < 3) continue;
      const [symptom, cause, ...fix] = parts;
      const slug = `${slugify(symptom).slice(0, 48)}-${createHash("sha1").update(line.trim()).digest("hex").slice(0, 6)}`;
      if (existsSync(join(KB_DIRECTORY, `${slug}.md`))) continue;
      const article = {
        slug,
        title: symptom.trim().replace(/\.$/, ""),
        type: "problema",
        tags: [],
        workspace: workspace ?? "",
        source: "APRENDIDO.md",
        updated: new Date().toISOString(),
        body: `## Síntoma\n\n${symptom.trim()}\n\n## Causa\n\n${cause.trim()}\n\n## Arreglo\n\n${fix.join(" → ").trim()}`,
      };
      writeFileSync(join(KB_DIRECTORY, `${slug}.md`), serialize(article));
      added += 1;
    }
  }
  writeLlmsTxt();
  return { added, total: listArticles().length };
};

// What every (non-bot) run is told: look here before chasing a strange bug, and leave what it learned.
export const KB_RULES = `Base de conocimiento: en ${KB_DIRECTORY} hay artículos de lo que ya se resolvió en estos proyectos (índice en llms.txt: guías, problemas resueltos con síntoma → causa → arreglo, preguntas frecuentes y migraciones).
- Antes de depurar algo raro o repetido, busca ahí (grep sobre la carpeta) por el síntoma.
- Si resolviste un problema que no era obvio, escribe un artículo nuevo en esa carpeta con la misma cabecera que los demás (title, type: problema, area, tags, workspace, updated; area es una de ${KB_AREAS.join(", ")}) y las secciones Síntoma, Causa y Arreglo. No lo anuncies con más de una línea.`;

// «Mandar a Conocimiento» desde el menú de un workspace: una sesión en ese workspace que repasa su contexto (código,
// CLAUDE.md, memoria, lo aprendido y sus sesiones) y deja la base al día: crea lo que falta y actualiza lo que ya hay.
export const kbSyncPrompt = (workspace) => {
  const own = listArticles().filter((article) => article.workspace === workspace.name);
  return `Pon al día la base de conocimiento con lo de este workspace («${workspace.name}», ${workspace.path}).

La base está en ${KB_DIRECTORY}: un .md por artículo con esta cabecera y luego el cuerpo en Markdown:
---
title: …
type: guia | problema | pregunta | migracion
area: ${KB_AREAS.join(" | ")}
tags: etiqueta, otra
workspace: ${workspace.name}
updated: ${new Date().toISOString()}
---

0. ${understandStep(workspace)}
1. Repasa el contexto: README, CLAUDE.md y AGENTS.md, la memoria y lo aprendido (APRENDIDO.md / PROGRESO.md si hay), el git log reciente y la estructura del código.
2. ${own.length ? `Ya hay ${own.length} artículos de este workspace (con workspace: ${workspace.name}); léelos y actualiza los que quedaron viejos o incompletos en el mismo archivo (cambia updated), sin duplicar:\n${own.map((article) => `   - ${article.slug}.md: ${article.title}`).join("\n")}` : "Todavía no hay artículos de este workspace."}
3. Escribe lo que falte, corto y útil para otro agente o para mí: cómo levantarlo y desplegarlo (guía), decisiones y convenciones de diseño, backend o infra (guía o pregunta), problemas que costaron y su arreglo (problema: Síntoma, Causa, Arreglo) y cambios grandes (migracion). Un tema por artículo, con su area.
4. El nombre del archivo es el título en minúsculas con guiones (sin acentos), .md. Nada de secretos ni contraseñas.
5. Al final responde con lo que quedó en el mapa (archivos y capas) y la lista de artículos creados y actualizados, una línea cada uno.`;
};
