import { COPY_ICON_HTML } from "./copy-icon";
import { fileTypeIconHtml } from "./file-type-icons";

const FILE_COLORS: Record<string, string> = { ts: "#3b9eff", tsx: "#3b9eff", js: "#f5d76e", jsx: "#f5d76e", mjs: "#f5d76e", cjs: "#f5d76e", css: "#f472b6", scss: "#f472b6", php: "#a78bfa", py: "#3dd68c", json: "#DEDAF4", md: "#a3a3a3", mdx: "#a3a3a3", html: "#ff8d97", htm: "#ff8d97", vue: "#3dd68c", svelte: "#ff8d97", sql: "#22d3ee", sh: "#c6f432", yml: "#ff8d97", yaml: "#ff8d97" };
const DEFAULT_FILE_COLOR = "#a3a3a3";

export const fileChipHtml = (path: string) => {
  const name = path.split("/").pop() ?? path;
  const extension = (name.split(".").pop() ?? "").toLowerCase();
  const color = FILE_COLORS[extension] ?? DEFAULT_FILE_COLOR;
  // The chip opens the file; the copy button next to it shows on hover and copies the full path.
  return `<span class="file-chip-wrap"><button type="button" class="file-chip" data-file-chip="${path}" data-tip="${path}" style="--file: ${color}">${fileTypeIconHtml(extension)}<span class="file-chip-name">${name}</span></button><button type="button" class="file-chip-copy" data-copy-url="${path}" data-tip="Copiar ruta">${COPY_ICON_HTML}</button></span>`;
};

// Several files in a row (list items or lines that each start with a chip) read as one card, one file per row: name,
// then the note in gray without its parentheses, and "línea ~248" as ":248" on the right (mockup chips-archivos A).
const FILE_CHIP_START = '<span class="file-chip-wrap">';
const FILE_CHIP_END = '</button></span>';
export const startsWithFileChip = (html: string) => html.trimStart().startsWith(FILE_CHIP_START);

const fileRowHtml = (html: string) => {
  const trimmed = html.trimStart();
  const chipEnd = trimmed.indexOf(FILE_CHIP_END) + FILE_CHIP_END.length;
  let note = trimmed.slice(chipEnd).trim().replace(/^[—–:-]\s*/, "");
  if (/^\(.*\)\.?$/.test(note)) note = note.replace(/^\(/, "").replace(/\)\.?$/, "");
  const line = /^l[ií]neas?\s*~?\s*(\d+(?:[-–]\d+)?)\s*[,:·]?\s*/i.exec(note);
  if (line) note = note.slice(line[0].length);
  return `<div class="file-row">${trimmed.slice(0, chipEnd)}<span class="file-row-note">${note}</span><span class="file-row-line">${line ? `:${line[1]}` : ""}</span></div>`;
};

export const fileRowsHtml = (items: string[]) => `<div class="file-rows">${items.map(fileRowHtml).join("")}</div>`;
