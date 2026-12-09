#!/usr/bin/env node
// MCP de mockups: lo que el MCP de Figma hace con un frame, pero con los mockups de Workspaces
// (~/.cache/agentation/mockups). Un agente busca el mockup, ve cómo está armado (estructura, tokens, variantes,
// captura) y recién ahí lo implementa. Solo lectura: nunca toca un mockup.
// JSON-RPC 2.0 por stdio, una línea por mensaje; sin dependencias para no sumar nada al monorepo.
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";
import { createInterface } from "node:readline";
import { listMockups, mockupFile, mockupInfo } from "../workspaces/mockups.mjs";
import { componentFile, listCatalog, workspaceSlug } from "../workspaces/catalogo.mjs";
import { listReferencias, referenciaFile } from "../workspaces/referencias.mjs";

const WORKSPACES_FILE = join(homedir(), ".config", "react-scan-lens", "workspaces.json");
const WORKSPACES_URL = process.env.LENS_WORKSPACES_URL ?? "http://localhost:4360";
const CHROME = ["/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser"].find((path) => existsSync(path));
const HTML_PAGE = 40_000;
const OUTLINE_MAX = 220;
const TOP = 16;

const readWorkspaces = () => {
  try {
    const parsed = JSON.parse(readFileSync(WORKSPACES_FILE, "utf8"));
    return Array.isArray(parsed) ? parsed.map((workspace) => ({ id: workspace.id, name: workspace.name, path: workspace.path, agentName: workspace.name })) : [];
  } catch {
    return [];
  }
};
const allMockups = (includeArchived) => listMockups({ workspaces: readWorkspaces(), currentId: null, includeArchived });
const linkOf = (mockupId, variant) => `${WORKSPACES_URL}/api/mockups/${mockupId}${variant ? `#${variant}` : ""}`;
const fold = (text) => String(text ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
// A React mockup's page only loads its mockup.tsx: what there is to read is the source.
const readHtml = (mockupId) => {
  try {
    return readFileSync(mockupFile(mockupId, "mockup.tsx"), "utf8");
  } catch {
    return readFileSync(mockupFile(mockupId, "mockup.html"), "utf8");
  }
};

// ── Cómo está armado: el HTML se lee con expresiones, sin DOM; alcanza para un mockup autocontenido. ──

const VOID_TAGS = new Set(["area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr"]);
const STRUCTURAL = new Set(["header", "nav", "main", "section", "article", "aside", "footer", "form", "dialog", "table", "ul", "ol", "h1", "h2", "h3", "h4", "button", "a", "input", "select", "textarea", "img", "svg", "label"]);
const TEXT_TAGS = new Set(["h1", "h2", "h3", "h4", "button", "a", "label"]);
const attr = (tag, name) => tag.match(new RegExp(`\\s${name}\\s*=\\s*("([^"]*)"|'([^']*)'|([^\\s>]+))`, "i"))?.slice(2).find((value) => value !== undefined) ?? "";
const stripCode = (html) => html.replace(/<!--[\s\S]*?-->/g, "").replace(/<(script|style|template)\b[\s\S]*?<\/\1>/gi, "");
// The element's own text: up to its closing tag, not whatever comes after it.
const textAfter = (html, from, name) => {
  const end = html.toLowerCase().indexOf(`</${name}`, from);
  return html.slice(from, end < 0 ? from + 400 : Math.min(end, from + 2000)).replace(/<svg\b[\s\S]*?<\/svg>/gi, " ").replace(/<[^>]*>?/g, " ").replace(/\s+/g, " ").trim().slice(0, 60);
};
// Tags HTML lets you leave open: a new <li> closes the previous one.
const IMPLICIT_CLOSE = new Set(["li", "p", "tr", "td", "th", "option", "dt", "dd"]);

// Un árbol con lo que importa para reconstruir la pantalla: landmarks, títulos, controles y todo lo que tenga id.
const outlineOf = (html) => {
  const body = stripCode(html.match(/<body[^>]*>([\s\S]*)<\/body>/i)?.[1] ?? html);
  const lines = [];
  // A stack of open tags, so a missing or stray closing tag doesn't shift everything after it.
  const open = [];
  for (const match of body.matchAll(/<\/?([a-zA-Z][\w-]*)\b[^>]*>/g)) {
    const [tag, rawName] = match;
    const name = rawName.toLowerCase();
    if (tag.startsWith("</")) {
      const at = open.findLastIndex((entry) => entry.name === name);
      if (at >= 0) open.length = at;
      continue;
    }
    if (IMPLICIT_CLOSE.has(name) && open.at(-1)?.name === name) open.pop();
    const selfClosing = VOID_TAGS.has(name) || tag.endsWith("/>");
    // Indented by the ancestors that are in the tree, not by the wrapper divs left out of it.
    const depth = open.filter((entry) => entry.shown).length;
    let shown = false;
    if (!open.some((entry) => entry.name === "svg")) {
      const id = attr(tag, "id");
      const variant = attr(tag, "data-variant") || attr(tag, "data-variante");
      if ((STRUCTURAL.has(name) || id || variant) && lines.length < OUTLINE_MAX) {
        const classes = attr(tag, "class").split(/\s+/).filter(Boolean).slice(0, 6).join(".");
        const text = TEXT_TAGS.has(name) ? textAfter(body, match.index + tag.length, name) : name === "img" ? attr(tag, "alt") : name === "input" ? attr(tag, "placeholder") || attr(tag, "type") : "";
        shown = true;
        lines.push(`${"  ".repeat(Math.min(depth, 12))}${name}${id ? `#${id}` : ""}${variant ? `[variante=${variant}]` : ""}${classes ? `.${classes}` : ""}${text ? `  "${text}"` : ""}`);
      }
    }
    if (!selfClosing) open.push({ name, shown });
  }
  if (lines.length >= OUTLINE_MAX) lines.push(`… (cortado en ${OUTLINE_MAX} líneas; usa leer_html para el detalle)`);
  return lines.join("\n");
};

const countTop = (values, limit = TOP) => {
  const counts = new Map();
  for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
  return [...counts].sort((first, second) => second[1] - first[1]).slice(0, limit).map(([value, count]) => `${value} ×${count}`);
};

// Los tokens de diseño que usa: variables CSS, colores, tipografías, tamaños, radios y espaciados, más Tailwind si lo hay.
const tokensOf = (html) => {
  const css = [...html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/gi)].map((match) => match[1]).join("\n") + "\n" + [...html.matchAll(/\sstyle\s*=\s*"([^"]*)"/gi)].map((match) => match[1]).join(";");
  const declared = (property) => [...css.matchAll(new RegExp(`(?:^|[;{\\s])${property}\\s*:\\s*([^;}{]+)`, "gi"))].map((match) => match[1].trim().replace(/\s*!important$/, ""));
  const classes = [...html.matchAll(/\sclass\s*=\s*"([^"]*)"/gi)].flatMap((match) => match[1].split(/\s+/).filter(Boolean));
  const tailwind = (pattern) => countTop(classes.filter((name) => pattern.test(name.replace(/^[\w-]+:/, ""))), 12);
  const usesTailwind = /cdn\.tailwindcss\.com|@tailwind|tailwindcss/i.test(html);
  return {
    variablesCss: [...new Map([...css.matchAll(/(--[\w-]+)\s*:\s*([^;}{]+)/g)].map((match) => [match[1], match[2].trim()]))].slice(0, 60).map(([name, value]) => `${name}: ${value}`),
    colores: countTop([...css.matchAll(/#[0-9a-f]{3,8}\b|(?:rgba?|hsla?|oklch|oklab|color-mix)\([^)]*\)/gi)].map((match) => match[0].toLowerCase())),
    tipografias: countTop(declared("font-family").map((value) => value.split(",")[0].replace(/['"]/g, "").trim())),
    tamanosTexto: countTop(declared("font-size")),
    pesos: countTop(declared("font-weight")),
    radios: countTop(declared("border-radius")),
    espaciados: countTop([...declared("gap"), ...declared("padding"), ...declared("margin")]),
    sombras: countTop(declared("box-shadow"), 6),
    fuentesCargadas: [...new Set([...html.matchAll(/fonts\.googleapis\.com\/css2?\?([^"' >]+)/g)].flatMap((match) => [...match[1].matchAll(/family=([^:&]+)/g)].map((family) => decodeURIComponent(family[1]).replace(/\+/g, " "))))],
    ...(usesTailwind || classes.some((name) => /^(bg|text|rounded|p[xy]?|gap)-/.test(name))
      ? { tailwind: { fondos: tailwind(/^bg-/), texto: tailwind(/^text-/), radios: tailwind(/^rounded/), espaciado: tailwind(/^(p[trblxy]?|m[trblxy]?|gap|space-[xy])-/), layout: tailwind(/^(flex|grid|grid-cols-\d+|col-span-\d+|items-|justify-)/) } }
      : {}),
  };
};

// Las variantes: secciones marcadas (data-variant, id de una letra) o los saltos #ancla de su barra.
const variantsOf = (html) => {
  const marked = [...html.matchAll(/<[a-z][\w-]*\b[^>]*\sdata-variante?\s*=\s*"([^"]+)"/gi)].map((match) => match[1]);
  const lettered = [...html.matchAll(/<(?:section|div|article)\b[^>]*\sid\s*=\s*"([a-z]|v\d+|variante-[\w-]+)"/gi)].map((match) => match[1]);
  const anchors = [...stripCode(html).matchAll(/<a\b[^>]*href\s*=\s*"#([\w-]+)"[^>]*>([\s\S]*?)<\/a>/gi)].map((match) => `#${match[1]} ${match[2].replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 50)}`);
  return { marcadas: [...new Set([...marked, ...lettered])], anclas: [...new Set(anchors)].slice(0, 20) };
};

// El trozo de HTML de un elemento por id, contando aperturas y cierres de su misma etiqueta.
const elementById = (html, id) => {
  const start = html.search(new RegExp(`<([a-zA-Z][\\w-]*)\\b[^>]*\\sid\\s*=\\s*["']${id.replace(/[^\w-]/g, "")}["']`));
  if (start < 0) return null;
  const name = html.slice(start + 1).match(/^[\w-]+/)?.[0];
  const pattern = new RegExp(`<(/?)${name}\\b[^>]*>`, "gi");
  pattern.lastIndex = start;
  let depth = 0;
  for (const match of html.matchAll(pattern)) {
    if (match.index < start) continue;
    depth += match[1] ? -1 : match[0].endsWith("/>") || VOID_TAGS.has(name) ? 0 : 1;
    if (depth <= 0) return html.slice(start, match.index + match[0].length);
  }
  return html.slice(start);
};

const screenshot = (mockupId, { ancho = 1440, alto = 900, variante } = {}) => {
  if (!CHROME) throw new Error("No hay Chrome ni Chromium para sacar la captura");
  const directory = mkdtempSync(join(tmpdir(), "mockups-mcp-"));
  try {
    const output = join(directory, "captura.png");
    const width = Math.min(Math.max(Number(ancho) || 1440, 320), 2560);
    const height = Math.min(Math.max(Number(alto) || 900, 320), 8000);
    spawnSync(CHROME, ["--headless=new", "--disable-gpu", "--hide-scrollbars", "--no-first-run", `--user-data-dir=${join(directory, "perfil")}`, `--window-size=${width},${height}`, "--virtual-time-budget=4000", `--screenshot=${output}`, linkOf(mockupId, variante)], { timeout: 30_000, stdio: "ignore" });
    if (!existsSync(output)) throw new Error(`Chrome no devolvió la captura (¿Workspaces está arriba en ${WORKSPACES_URL}?)`);
    return readFileSync(output).toString("base64");
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
};

// ── Herramientas ──

const text = (value) => ({ content: [{ type: "text", text: typeof value === "string" ? value : JSON.stringify(value, null, 2) }] });

const TOOLS = [
  {
    name: "buscar_mockups",
    description: "Busca entre los mockups de Workspaces por texto (pedido, id, categoría), proyecto o categoría. Devuelve id, pedido, proyecto, categoría, fecha y link. Sin filtros, los más recientes.",
    inputSchema: {
      type: "object",
      properties: {
        texto: { type: "string", description: "Palabras a buscar en el pedido, el id o la categoría" },
        proyecto: { type: "string", description: "Nombre del workspace/proyecto (ej. relay, erp)" },
        categoria: { type: "string" },
        archivados: { type: "boolean", description: "Incluir los archivados" },
        limite: { type: "number", description: "Por defecto 20" },
      },
    },
    run: ({ texto, proyecto, categoria, archivados, limite = 20 }) => {
      const words = fold(texto).split(/\s+/).filter(Boolean);
      const found = allMockups(Boolean(archivados))
        .filter((mockup) => !proyecto || fold(mockup.workspaceName).includes(fold(proyecto)))
        .filter((mockup) => !categoria || fold(mockup.category).includes(fold(categoria)))
        .filter((mockup) => words.every((word) => fold(`${mockup.request} ${mockup.id} ${mockup.category} ${mockup.page}`).includes(word)))
        .slice(0, Math.min(Math.max(Number(limite) || 20, 1), 100))
        .map((mockup) => ({ id: mockup.id, pedido: mockup.request, proyecto: mockup.workspaceName, categoria: mockup.category, modo: mockup.mode, creado: new Date(mockup.createdAt).toISOString().slice(0, 16), archivado: mockup.archived || undefined, link: linkOf(mockup.id) }));
      return text(found.length ? found : "No hay mockups con esos filtros.");
    },
  },
  {
    name: "ver_mockup",
    description: "Cómo está armado un mockup antes de implementarlo: su pedido y proyecto, el árbol de la pantalla (landmarks, títulos, controles, ids), los tokens que usa (variables CSS, colores, tipografías, tamaños, radios, espaciados, Tailwind) y sus variantes. Con captura=true agrega una imagen.",
    inputSchema: {
      type: "object",
      properties: {
        id: { type: "string" },
        captura: { type: "boolean", description: "Agregar una captura de la pantalla (Chrome headless)" },
        variante: { type: "string", description: "Ancla de la variante para la captura (ej. a, b)" },
      },
      required: ["id"],
    },
    run: ({ id, captura, variante }) => {
      const info = mockupInfo(String(id));
      const html = readHtml(info.id);
      const summary = {
        id: info.id,
        pedido: info.request,
        modo: info.mode,
        categoria: info.category,
        pagina: info.page || undefined,
        carpetaProyecto: info.folder || undefined,
        versiones: info.versions.length,
        link: linkOf(info.id),
        tamano: `${Math.round(html.length / 1024)} KB`,
        variantes: variantsOf(html),
        tokens: tokensOf(html),
      };
      const content = [...text(summary).content, { type: "text", text: `Estructura:\n${outlineOf(html)}` }];
      if (captura) content.push({ type: "image", data: screenshot(info.id, { variante }), mimeType: "image/png" });
      return { content };
    },
  },
  {
    name: "leer_html",
    description: "El HTML del mockup tal cual (o su mockup.tsx, si es un mockup en React), para copiar el detalle exacto. Con elemento (un id) devuelve solo ese bloque; si no, por páginas de 40 000 caracteres.",
    inputSchema: {
      type: "object",
      properties: {
        id: { type: "string" },
        elemento: { type: "string", description: "id de un elemento (sin #)" },
        pagina: { type: "number", description: "Página, desde 1" },
        version: { type: "number", description: "Una versión guardada en vez de la actual" },
      },
      required: ["id"],
    },
    run: ({ id, elemento, pagina = 1, version }) => {
      const info = mockupInfo(String(id));
      const html = version ? readFileSync(join(mockupFile(info.id, "versiones"), `v${Number.parseInt(version, 10)}.html`), "utf8") : readHtml(info.id);
      if (elemento) return text(elementById(html, String(elemento)) ?? `No hay un elemento con id "${elemento}".`);
      const pages = Math.max(1, Math.ceil(html.length / HTML_PAGE));
      const page = Math.min(Math.max(Number.parseInt(pagina, 10) || 1, 1), pages);
      return text(`<!-- página ${page} de ${pages} -->\n${html.slice((page - 1) * HTML_PAGE, page * HTML_PAGE)}`);
    },
  },
  {
    name: "captura_mockup",
    description: "Una captura del mockup como lo ve el usuario (Chrome headless contra Workspaces). Ancho y alto en px; variante = ancla.",
    inputSchema: {
      type: "object",
      properties: { id: { type: "string" }, ancho: { type: "number" }, alto: { type: "number" }, variante: { type: "string" } },
      required: ["id"],
    },
    run: ({ id, ancho, alto, variante }) => {
      const info = mockupInfo(String(id));
      return { content: [{ type: "image", data: screenshot(info.id, { ancho, alto, variante }), mimeType: "image/png" }, { type: "text", text: linkOf(info.id, variante) }] };
    },
  },
  {
    name: "buscar_componentes",
    description: "Busca en el catálogo de componentes en React de los mockups (~/.cache/agentation/catalogo/<workspace>/<Nombre>.tsx). Míralo antes de dibujar una pieza: si existe, impórtala con su importPath y mejórala en vez de rehacerla. Devuelve nombre, descripción, importPath, archivo y en qué mockups se usa.",
    inputSchema: {
      type: "object",
      properties: {
        texto: { type: "string", description: "Palabras a buscar en el nombre o la descripción" },
        proyecto: { type: "string", description: "Nombre del workspace/proyecto; sin él, todos" },
      },
    },
    run: ({ texto, proyecto }) => {
      const words = fold(texto).split(/\s+/).filter(Boolean);
      const slug = proyecto ? workspaceSlug(proyecto) : "";
      const found = listCatalog()
        .filter((group) => !slug || group.workspace.includes(slug))
        .flatMap((group) => group.components.map((component) => ({ ...component, workspace: group.workspace })))
        .filter((component) => words.every((word) => fold(`${component.name} ${component.description}`).includes(word)))
        .map((component) => ({ workspace: component.workspace, nombre: component.name, descripcion: component.description, importPath: component.importPath, archivo: component.file, usadoEn: component.usedIn, conEjemplo: component.hasExample }));
      return text(found.length ? found : "No hay componentes con esos filtros.");
    },
  },
  {
    name: "leer_componente",
    description: "El código de un componente del catálogo (su .tsx), para reusarlo o mejorarlo.",
    inputSchema: {
      type: "object",
      properties: { workspace: { type: "string" }, nombre: { type: "string" } },
      required: ["workspace", "nombre"],
    },
    run: ({ workspace, nombre }) => text(readFileSync(componentFile(String(workspace), String(nombre)), "utf8")),
  },
  {
    name: "buscar_referencias",
    description:
      "Antes de diseñar un mockup: referencias de cómo ya se resolvió un patrón (tabla densa, vacío de lista, cabecera de detalle…). Devuelve hasta 3 fichas de mockups distintos con su captura, el patrón, la anatomía y la decisión de diseño. Son criterio, no plantilla: míralas, combínalas y diseña de nuevo; ningún bloque puede salir igual. Para un detalle exacto (una medida, una sombra) usa leer_referencia.",
    inputSchema: {
      type: "object",
      properties: {
        texto: { type: "string", description: "El patrón o la pieza que vas a diseñar, ej. «tabla de leads con acciones», «vacío con filtros»" },
        proyecto: { type: "string", description: "Solo de este proyecto (ej. relay). Sin esto busca en todos, que da más variedad" },
        tipo: { type: "string", description: "pantalla, tabla, lista, tarjeta, formulario, detalle, vacío, cargando, error, navegación, cabecera, modal, panel, gráfico" },
        limite: { type: "number", description: "Por defecto 3, máximo 5" },
        capturas: { type: "boolean", description: "Incluir las capturas (por defecto sí)" },
      },
    },
    run: ({ texto, proyecto, tipo, limite = 3, capturas = true }) => {
      const fichas = listReferencias({ texto, proyecto, tipo, limite: Math.min(Number(limite) || 3, 5), variadas: true });
      if (!fichas.length) return text("No hay referencias para eso todavía. Diseña desde cero con las reglas de siempre.");
      const content = [];
      for (const ficha of fichas) {
        content.push({ type: "text", text: [`## ${ficha.patron} (${ficha.tipo})`, `id: ${ficha.id} · proyecto: ${ficha.proyecto} · frame: «${ficha.frame}»${ficha.variante ? ` de «${ficha.variante}»` : ""}`, ficha.anatomia.length ? `Anatomía:\n${ficha.anatomia.map((parte) => `- ${parte}`).join("\n")}` : "", ficha.decision ? `Decisión: ${ficha.decision}` : ""].filter(Boolean).join("\n") });
        if (capturas) content.push({ type: "image", data: readFileSync(referenciaFile(ficha.id, "webp")).toString("base64"), mimeType: "image/webp" });
      }
      content.push({ type: "text", text: "Recuerda: son referencias. Toma el criterio (jerarquía, densidad, cómo se resuelven los estados) y diseña la pieza de nuevo para este caso, con los tokens y textos reales de este proyecto." });
      return { content };
    },
  },
  {
    name: "leer_referencia",
    description: "El HTML de una ficha de referencia (el frame tal cual estaba en su mockup), solo para consultar un detalle exacto. No lo copies entero.",
    inputSchema: { type: "object", properties: { id: { type: "string" } }, required: ["id"] },
    run: ({ id }) => {
      const html = readFileSync(referenciaFile(String(id), "html"), "utf8");
      return text(html.length > HTML_PAGE ? `${html.slice(0, HTML_PAGE)}\n<!-- recortado: ${Math.round(html.length / 1024)} KB -->` : html);
    },
  },
];

const INSTRUCTIONS =
  "Mockups de Lens Workspaces. Antes de implementar una pantalla que tiene mockup: buscar_mockups para encontrarlo, " +
  "ver_mockup (con captura=true) para entender cómo está armado, leer_html con elemento para el detalle exacto. " +
  "Antes de diseñar un mockup nuevo: buscar_referencias con el patrón que vas a armar, para tomar criterio (no para copiar). " +
  "Las piezas en React de los mockups están en el catálogo por workspace: buscar_componentes antes de dibujar una pieza, y si existe, impórtala y mejórala. " +
  "Al usuario se le entrega siempre el link http del mockup, nunca una ruta de archivo.";

const handle = async (message) => {
  const { id, method, params = {} } = message;
  if (method === "initialize")
    return { protocolVersion: params.protocolVersion ?? "2025-06-18", capabilities: { tools: {} }, serverInfo: { name: "mockups", version: "0.0.1" }, instructions: INSTRUCTIONS };
  if (method === "ping") return {};
  if (method === "tools/list") return { tools: TOOLS.map(({ run, ...tool }) => tool) };
  if (method === "tools/call") {
    const tool = TOOLS.find((candidate) => candidate.name === params.name);
    if (!tool) throw Object.assign(new Error(`Herramienta desconocida: ${params.name}`), { code: -32602 });
    try {
      return await tool.run(params.arguments ?? {});
    } catch (error) {
      return { ...text(`Error: ${error.message}`), isError: true };
    }
  }
  if (id === undefined) return undefined;
  throw Object.assign(new Error(`Método desconocido: ${method}`), { code: -32601 });
};

const send = (payload) => process.stdout.write(`${JSON.stringify(payload)}\n`);
createInterface({ input: process.stdin }).on("line", async (line) => {
  if (!line.trim()) return;
  let message;
  try {
    message = JSON.parse(line);
  } catch {
    return send({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "JSON inválido" } });
  }
  try {
    const result = await handle(message);
    if (message.id !== undefined && result !== undefined) send({ jsonrpc: "2.0", id: message.id, result });
  } catch (error) {
    if (message.id !== undefined) send({ jsonrpc: "2.0", id: message.id, error: { code: error.code ?? -32603, message: error.message } });
  }
});
