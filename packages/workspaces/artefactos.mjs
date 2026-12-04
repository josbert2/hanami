// Artefactos: piezas que el agente arma para que las veas al lado del chat, como los de Claude: una página HTML, un
// componente de React, un SVG, un diagrama en Mermaid o un documento en Markdown. Cada uno guarda sus versiones en
// ~/.cache/agentation/artefactos/<id>/ (meta.json + v1.txt, v2.txt…) y se ve aislado en un iframe (GET /api/artefactos/:id/ver).
import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
import { homedir } from "node:os";
import { join } from "node:path";
import { createSdkMcpServer, tool } from "@anthropic-ai/claude-agent-sdk";
const { z } = await import(pathToFileURL(createRequire(import.meta.resolve("@anthropic-ai/claude-agent-sdk")).resolve("zod")).href);

export const ARTEFACTOS_DIRECTORY = join(homedir(), ".cache", "agentation", "artefactos");
export const ARTEFACTO_TIPOS = ["html", "react", "svg", "mermaid", "markdown"];

export class ArtefactoError extends Error {}

const folder = (id) => {
  if (!/^[a-z0-9-]+$/.test(String(id))) throw new ArtefactoError("Ese artefacto no existe");
  return join(ARTEFACTOS_DIRECTORY, id);
};
const readMeta = (id) => {
  const path = join(folder(id), "meta.json");
  if (!existsSync(path)) throw new ArtefactoError("Ese artefacto no existe");
  return JSON.parse(readFileSync(path, "utf8"));
};
const writeMeta = (meta) => writeFileSync(join(folder(meta.id), "meta.json"), JSON.stringify(meta, null, 2));
const slug = (text) =>
  String(text)
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40) || "artefacto";

export const listArtefactos = (workspaceId) =>
  (existsSync(ARTEFACTOS_DIRECTORY) ? readdirSync(ARTEFACTOS_DIRECTORY) : [])
    .map((id) => {
      try {
        return readMeta(id);
      } catch {
        return null;
      }
    })
    .filter((meta) => meta && (!workspaceId || meta.workspaceId === workspaceId))
    .sort((a, b) => String(b.actualizado).localeCompare(String(a.actualizado)));

export const getArtefacto = (id) => readMeta(id);

export const artefactoFuente = (id, version) => {
  const meta = readMeta(id);
  const n = version ? Number(version) : meta.versiones;
  if (!Number.isInteger(n) || n < 1 || n > meta.versiones) throw new ArtefactoError("Esa versión no existe");
  return { meta, version: n, fuente: readFileSync(join(folder(id), `v${n}.txt`), "utf8") };
};

export const createArtefacto = ({ titulo, tipo, contenido, workspaceId = null, sessionId = null }) => {
  if (!ARTEFACTO_TIPOS.includes(tipo)) throw new ArtefactoError(`El tipo tiene que ser uno de: ${ARTEFACTO_TIPOS.join(", ")}`);
  const id = `${slug(titulo)}-${randomBytes(3).toString("hex")}`;
  mkdirSync(folder(id), { recursive: true });
  const now = new Date().toISOString();
  const meta = { id, titulo: String(titulo).trim() || "Sin título", tipo, workspaceId, sessionId, creado: now, actualizado: now, versiones: 1 };
  writeFileSync(join(folder(id), "v1.txt"), String(contenido));
  writeMeta(meta);
  return meta;
};

export const updateArtefacto = (id, { contenido, titulo }) => {
  const meta = readMeta(id);
  meta.versiones += 1;
  meta.actualizado = new Date().toISOString();
  if (titulo) meta.titulo = String(titulo).trim();
  writeFileSync(join(folder(id), `v${meta.versiones}.txt`), String(contenido));
  writeMeta(meta);
  return meta;
};

// Publicado en Lens Sync: { url, version, at }, o null al dejar de publicarlo.
export const setPublicado = (id, publicado) => {
  const meta = readMeta(id);
  if (publicado) meta.publicado = publicado;
  else delete meta.publicado;
  writeMeta(meta);
  return meta;
};

export const deleteArtefacto = (id) => {
  readMeta(id);
  rmSync(folder(id), { recursive: true, force: true });
};

const escapeHtml = (text) => String(text).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
const BASE_STYLE = `<style>html,body{margin:0;min-height:100%;background:#fff;color:#111;font:15px/1.6 Inter,system-ui,sans-serif}</style>`;
const page = (head, body) => `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">${head}</head><body>${body}</body></html>`;

// El documento que va en el iframe. React y Markdown se arman con librerías del CDN, como en los artefactos de Claude.
export const renderArtefacto = (id, version) => {
  const { meta, fuente } = artefactoFuente(id, version);
  switch (meta.tipo) {
    case "html":
      return /<html[\s>]/i.test(fuente) ? fuente : page(BASE_STYLE, fuente);
    case "svg":
      return page(`${BASE_STYLE}<style>body{display:grid;place-items:center;min-height:100vh}svg{max-width:100%;height:auto}</style>`, fuente);
    case "mermaid":
      return page(
        `${BASE_STYLE}<style>body{display:grid;place-items:center;min-height:100vh;padding:24px;box-sizing:border-box}</style>`,
        `<pre class="mermaid">${escapeHtml(fuente)}</pre><script type="module">import mermaid from "https://cdn.jsdelivr.net/npm/mermaid@11/dist/mermaid.esm.min.mjs";mermaid.initialize({startOnLoad:true,theme:"neutral"});</script>`,
      );
    case "markdown":
      return page(
        `${BASE_STYLE}<style>body{max-width:760px;margin:0 auto;padding:32px 28px}pre{background:#f4f4f5;padding:12px 14px;border-radius:8px;overflow:auto}code{font:13px ui-monospace,monospace}table{border-collapse:collapse}td,th{border:1px solid #e4e4e7;padding:6px 10px}img{max-width:100%}</style>`,
        `<article id="doc"></article><script id="src" type="text/plain">${fuente.replaceAll("</script", "<\\/script")}</script><script type="module">import { marked } from "https://cdn.jsdelivr.net/npm/marked@15/lib/marked.esm.js";document.getElementById("doc").innerHTML = marked.parse(document.getElementById("src").textContent);</script>`,
      );
    case "react": {
      // El componente exporta por defecto; los imports de react se cambian por el React global (UMD). Babel compila con
      // el runtime clásico (React.createElement): el automático de Babel 8 metería un import de react/jsx-runtime.
      const code = fuente
        .replace(/^\s*import\s+[^;]*?from\s+["']react["'];?\s*$/gm, "")
        .replace(/^\s*import\s+[^;]*?from\s+["']react-dom(\/client)?["'];?\s*$/gm, "")
        .replace(/export\s+default\s+function\s+(\w+)/, "function $1")
        .replace(/export\s+default\s+/, "const __Artefacto = ");
      const name = fuente.match(/export\s+default\s+function\s+(\w+)/)?.[1];
      return page(
        `<script src="https://cdn.tailwindcss.com"></script><script crossorigin src="https://unpkg.com/react@18/umd/react.production.min.js"></script><script crossorigin src="https://unpkg.com/react-dom@18/umd/react-dom.production.min.js"></script><script src="https://unpkg.com/@babel/standalone@7/babel.min.js"></script>${BASE_STYLE}`,
        `<div id="root"></div><script id="src" type="text/plain">${`const { useState, useEffect, useMemo, useRef, useCallback, useReducer, Fragment } = React;\n${code}\nReactDOM.createRoot(document.getElementById("root")).render(React.createElement(${name ?? "__Artefacto"}));`.replaceAll("</script", "<\\/script")}</script><script>try{const out=Babel.transform(document.getElementById("src").textContent,{filename:"artefacto.tsx",presets:[["react",{runtime:"classic"}],["typescript",{isTSX:true,allExtensions:true}]]}).code;new Function(out)()}catch(error){document.getElementById("root").innerHTML='<pre style="margin:16px;padding:14px;border-radius:8px;background:#fef2f2;color:#991b1b;font:12px/1.5 ui-monospace,monospace;white-space:pre-wrap"></pre>';document.querySelector("#root pre").textContent=String(error&&error.message||error)}</script>`,
      );
    }
    default:
      return page(BASE_STYLE, `<pre>${escapeHtml(fuente)}</pre>`);
  }
};

export const ARTEFACTOS_RULES = `Artefactos: con las herramientas del servidor "artefactos" puedes crear piezas que el usuario ve al lado del chat y en la vista Artefactos, como los artefactos de Claude. Úsalos cuando pida algo para ver o usar por sí mismo y que tenga más de unas pocas líneas: una página o prototipo (html), un componente interactivo (react: un archivo con export default, Tailwind disponible, sin otros imports que react), un gráfico o ícono (svg), un diagrama (mermaid) o un documento para leer o compartir (markdown). Para cambiar uno que ya existe usa actualizar_artefacto con el contenido completo nuevo: queda como otra versión. No lo uses para código del repo del usuario, que va en sus archivos. Al terminar dile en una línea qué armaste; la tarjeta del artefacto ya sale en el chat.`;

const text = (value) => ({ content: [{ type: "text", text: value }] });
const safely = (run) => async (input) => {
  try {
    return text(await run(input));
  } catch (error) {
    return { ...text(error.message), isError: true };
  }
};

export const artefactosServer = (workspaceId, sessionId = () => null, onChange = () => {}) =>
  createSdkMcpServer({
    name: "artefactos",
    version: "1.0.0",
    tools: [
      tool(
        "crear_artefacto",
        "Crea un artefacto que el usuario ve al lado del chat. tipo: html (página completa o fragmento), react (componente con export default; Tailwind disponible), svg, mermaid o markdown. Devuelve su id.",
        { titulo: z.string().describe("Título corto, en español"), tipo: z.enum(ARTEFACTO_TIPOS), contenido: z.string().describe("El código o texto completo") },
        safely(({ titulo, tipo, contenido }) => {
          const meta = createArtefacto({ titulo, tipo, contenido, workspaceId, sessionId: sessionId() });
          onChange(meta.id);
          return `Artefacto «${meta.titulo}» creado. id: ${meta.id}`;
        }),
      ),
      tool(
        "actualizar_artefacto",
        "Guarda una nueva versión de un artefacto con el contenido completo nuevo (las anteriores quedan en su historial).",
        { id: z.string(), contenido: z.string(), titulo: z.string().optional() },
        safely(({ id, contenido, titulo }) => {
          const meta = updateArtefacto(id, { contenido, titulo });
          onChange(meta.id);
          return `Artefacto «${meta.titulo}» actualizado a la versión ${meta.versiones}. id: ${meta.id}`;
        }),
      ),
      tool("leer_artefacto", "El contenido de la última versión de un artefacto.", { id: z.string() }, safely(({ id }) => {
        const { meta, fuente, version } = artefactoFuente(id);
        return `«${meta.titulo}» (${meta.tipo}, versión ${version}):\n\n${fuente}`;
      })),
      tool("listar_artefactos", "Los artefactos de este workspace: id, título, tipo y versiones.", {}, safely(() => {
        const list = listArtefactos(workspaceId);
        return list.length ? list.map((meta) => `- ${meta.id} · «${meta.titulo}» · ${meta.tipo} · v${meta.versiones}`).join("\n") : "Este workspace todavía no tiene artefactos.";
      })),
    ],
  });
