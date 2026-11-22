// Refero: fichas de estilo de sitios reales (paleta, tipografía, espaciado, componentes), una por archivo .md en
// ~/.config/react-scan-lens/refero. La lista sale de la cabecera de cada ficha (nombre, frase, tema, primeros colores
// y fuente) y se guarda en memoria hasta que cambie la carpeta.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

const DIR = join(homedir(), ".config", "react-scan-lens", "refero");
const ID = /^[a-z0-9][a-z0-9-]{0,120}$/;

const parse = (id, text) => {
  const head = text.slice(0, 6000);
  const name = /^# (.+?)(?: — Style Reference)?\s*$/m.exec(head)?.[1]?.trim() ?? id;
  const tagline = /^> (.+)$/m.exec(head)?.[1]?.trim() ?? "";
  const theme = /^\*\*Theme:\*\*\s*(\w+)/m.exec(head)?.[1]?.toLowerCase() ?? "light";
  const colorsBlock = /## Tokens — Colors([\s\S]*?)(\n## |$)/.exec(text)?.[1] ?? "";
  const colors = [...colorsBlock.matchAll(/^\|\s*([^|]+?)\s*\|\s*`(#[0-9a-fA-F]{3,8})`/gm)].slice(0, 8).map(([, label, value]) => ({ name: label, value }));
  const font = /^### ([^—\n]+?) —/m.exec(text)?.[1]?.trim() ?? "";
  return { id, name, tagline, theme, colors, font };
};

let cache = { mtime: 0, items: [] };

export const listRefero = () => {
  let mtime = 0;
  try {
    mtime = statSync(DIR).mtimeMs;
  } catch {
    return [];
  }
  if (mtime === cache.mtime) return cache.items;
  const items = readdirSync(DIR)
    .filter((file) => file.endsWith(".md"))
    .map((file) => parse(file.slice(0, -3), readFileSync(join(DIR, file), "utf8")))
    .sort((left, right) => left.name.localeCompare(right.name, "es", { sensitivity: "base" }));
  cache = { mtime, items };
  return items;
};

export const readRefero = (id) => {
  if (!ID.test(id)) return null;
  try {
    return readFileSync(join(DIR, `${id}.md`), "utf8");
  } catch {
    return null;
  }
};
