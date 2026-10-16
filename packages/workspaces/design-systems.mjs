// Each workspace's design system for Lens Mockups: the files that define its look (Tailwind config, CSS variables,
// font imports, UI components) are gathered here, Mochi turns them into fonts, colors, radius and rules, and the
// result is kept in mockups.db so every new mockup in that workspace starts from it.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const SKIP_DIRECTORIES = new Set(["node_modules", ".git", ".next", "dist", "build", "out", ".turbo", ".cache", "vendor", "coverage", "storage", ".vercel", "public"]);
const MAX_DEPTH = 5;
const MAX_FILES_SCANNED = 30_000;
const FILE_CHARS = 7000;
const TOTAL_CHARS = 42_000;
const COMPONENTS_LISTED = 60;

const isStyleFile = (name) => /\.(css|scss)$/.test(name);
const isTailwindConfig = (name) => /^tailwind\.config\.(js|cjs|mjs|ts)$/.test(name);
const isFontEntry = (name) => /^(layout|_app|_document|root)\.(tsx|jsx|ts|js)$/.test(name) || name === "index.html" || /^app\.blade\.php$/.test(name);
const isThemeFile = (name) => /^(theme|tokens|colors|design-tokens)\.(ts|js|json)$/.test(name);

// Breadth first, so a project's own src/ wins over deep vendored folders when the scan hits its cap.
const walk = (root) => {
  const found = [];
  let scanned = 0;
  let level = [root];
  for (let depth = 0; depth <= MAX_DEPTH && level.length && scanned < MAX_FILES_SCANNED; depth += 1) {
    const next = [];
    for (const folder of level) {
      let entries = [];
      try {
        entries = readdirSync(folder, { withFileTypes: true });
      } catch {
        continue;
      }
      for (const entry of entries) {
        if (entry.name.startsWith(".")) continue;
        scanned += 1;
        const full = join(folder, entry.name);
        if (entry.isDirectory()) {
          if (!SKIP_DIRECTORIES.has(entry.name)) next.push(full);
        } else found.push(full);
      }
    }
    level = next;
  }
  return found;
};

const readCapped = (file) => {
  try {
    if (statSync(file).size > 400_000) return "";
    return readFileSync(file, "utf8").slice(0, FILE_CHARS);
  } catch {
    return "";
  }
};

// The look-defining files, most telling first: theme CSS with variables, Tailwind config, font entries, token files.
export const collectDesignSources = (projectPath) => {
  const files = walk(projectPath);
  const name = (file) => file.split("/").pop() ?? "";
  // Built bundles (hashed names, minified lines) repeat the source badly: only hand-written stylesheets count.
  const isBuilt = (file, text) => /([-.][\w]{8,}|^[0-9a-f]{12,})\.css$/.test(name(file)) || /\/(build|buildvite|assets\/vite)\//.test(file) || text.split("\n").length < text.length / 400;
  const styles = files
    .filter((file) => isStyleFile(name(file)))
    .map((file) => ({ file, text: readCapped(file) }))
    .filter(({ file, text }) => text && !isBuilt(file, text));
  const themed = styles.filter(({ text }) => /:root|@theme|--[\w-]+\s*:/.test(text)).sort((first, second) => (second.text.match(/--[\w-]+\s*:/g)?.length ?? 0) - (first.text.match(/--[\w-]+\s*:/g)?.length ?? 0));
  const picked = [
    ...files.filter((file) => relative(projectPath, file).split("/").length <= 2 && /^design[\w-]*\.md$/i.test(name(file))).slice(0, 2).map((file) => ({ file, text: readCapped(file) })),
    ...themed.slice(0, 4),
    ...files.filter((file) => isTailwindConfig(name(file))).map((file) => ({ file, text: readCapped(file) })),
    ...files.filter((file) => isFontEntry(name(file))).slice(0, 3).map((file) => ({ file, text: readCapped(file) })),
    ...files.filter((file) => isThemeFile(name(file))).slice(0, 2).map((file) => ({ file, text: readCapped(file) })),
  ];
  const components = files.filter((file) => /\/components\/(ui|base|common)\/[^/]+\.(tsx|jsx|vue|svelte)$/.test(file)).map((file) => name(file).replace(/\.\w+$/, "")).slice(0, COMPONENTS_LISTED);
  let dependencies = [];
  try {
    const manifest = JSON.parse(readFileSync(join(projectPath, "package.json"), "utf8"));
    dependencies = Object.keys({ ...manifest.dependencies, ...manifest.devDependencies }).filter((dependency) => /tailwind|radix|shadcn|base-ui|mui|chakra|mantine|headless|daisy|framer|motion|font|lucide|icons|phosphor|tabler|heroicons/.test(dependency));
  } catch {}
  let total = 0;
  const sources = [];
  for (const { file, text } of picked) {
    if (!text.trim() || total > TOTAL_CHARS) continue;
    total += text.length;
    sources.push({ path: relative(projectPath, file), text });
  }
  return { sources, components, dependencies };
};

export const designSystemPrompt = ({ workspace, collected }) =>
  [
    "Eres Mochi. Lee los archivos de estilo de este proyecto y saca su sistema de diseño real, tal como está en el código. No inventes: si algo no aparece, déjalo vacío.",
    `Proyecto: ${workspace.name}.`,
    collected.dependencies.length ? `Librerías de UI: ${collected.dependencies.join(", ")}.` : "",
    collected.components.length ? `Componentes de UI del proyecto: ${collected.components.join(", ")}.` : "",
    ...collected.sources.map((source) => `--- ${source.path} ---\n${source.text}`),
    "",
    "Responde SOLO con un JSON válido, sin texto antes ni después, con esta forma:",
    '{"summary":"una frase sobre cómo se ve","fonts":{"heading":"familia de titulares","body":"familia de texto","mono":"familia mono o vacío"},"colors":{"background":"#hex","surface":"#hex","text":"#hex","muted":"#hex","border":"#hex","accent":"#hex","success":"#hex","warning":"#hex","danger":"#hex"},"palette":[{"name":"nombre del token tal cual (p. ej. --primary o primary-500)","value":"#hex"}],"radius":{"small":"px","medium":"px","large":"px"},"shadows":"cómo usa las sombras, corto","components":["componentes clave y cómo se ven, corto"],"rules":["reglas visibles del sistema, máx. 6, cortas"],"sources":["rutas de los archivos que usaste"]}',
    "Colores en hex (convierte hsl/oklch/rgb a hex aproximado). palette con máx. 14 tokens, los más usados. Español neutro, frases cortas.",
  ]
    .filter(Boolean)
    .join("\n");

const HEX = /^#[0-9a-f]{3,8}$/i;
const text = (value, max = 120) => (typeof value === "string" ? value.trim().slice(0, max) : "");
const hex = (value) => (typeof value === "string" && HEX.test(value.trim()) ? value.trim() : "");
const list = (value, max, chars = 140) => (Array.isArray(value) ? value.map((item) => text(item, chars)).filter(Boolean).slice(0, max) : []);

// Only the known keys with sane values pass, so a sloppy answer never breaks the picker or the request.
export const parseDesignSystem = (raw) => {
  const match = String(raw ?? "").match(/\{[\s\S]*\}/);
  let data = {};
  try {
    data = match ? JSON.parse(match[0]) : {};
  } catch {
    data = {};
  }
  const colors = {};
  for (const key of ["background", "surface", "text", "muted", "border", "accent", "success", "warning", "danger"]) {
    const value = hex(data.colors?.[key]);
    if (value) colors[key] = value;
  }
  const radius = {};
  for (const key of ["small", "medium", "large"]) {
    const value = text(String(data.radius?.[key] ?? ""), 12);
    if (value) radius[key] = /^\d+(\.\d+)?$/.test(value) ? `${value}px` : value;
  }
  return {
    summary: text(data.summary, 240),
    fonts: { heading: text(data.fonts?.heading, 60), body: text(data.fonts?.body, 60), mono: text(data.fonts?.mono, 60) },
    colors,
    palette: (Array.isArray(data.palette) ? data.palette : [])
      .map((item) => ({ name: text(item?.name, 40), value: hex(item?.value) }))
      .filter((item) => item.name && item.value)
      .slice(0, 14),
    radius,
    shadows: text(data.shadows, 280),
    components: list(data.components, 8),
    rules: list(data.rules, 6),
    sources: list(data.sources, 10, 200),
  };
};
