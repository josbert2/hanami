import { CHECKLIST_NOTE_HEADER } from "../checklist/checklist-parse";
import type { ParsedUserMessage } from "../thread-types";

const listLines = (block: string) =>
  block
    .split("\n")
    .slice(1)
    .map((line) => line.replace(/^-\s*/, "").trim())
    .filter(Boolean);

// Your message as you meant it: what Workspaces appended for Claude (quotes, files, references, snippets) comes out
// as cards and chips instead of raw text.
export const parseUserMessage = (raw: unknown): ParsedUserMessage => {
  let text = String(raw ?? "");
  const result: ParsedUserMessage = { text: "", quotes: [], files: [], references: [], snippets: [], checklist: [], imageCount: 0, fromBoard: false };
  const boardMatch = text.match(/^Pedido del tablero #[\w-]+: ([\s\S]*?)\n\nYa está anotado:[^\n]*$/);
  if (boardMatch) {
    result.fromBoard = true;
    text = boardMatch[1] ?? "";
  }
  text = text.replace(/(?:^|\n\n)De (la terminal|el Diff[^:\n]*):\n```\w*\n([\s\S]*?)\n```/g, (_match, label: string, body: string) => {
    result.snippets.push({ label: label === "la terminal" ? "Terminal" : label.replace(/^el /, ""), text: body });
    return "";
  });
  const kept: string[] = [];
  for (const block of text.split(/\n{2,}/)) {
    const trimmed = block.trim();
    if (!trimmed) continue;
    if (/^Delega lo que pido con @/.test(trimmed) || /^Imágenes adjuntas \(también en disco\)/.test(trimmed) || /^Agentes para este pedido:/.test(trimmed)) continue;
    if (/^📎 \d+ imagen/.test(trimmed)) {
      result.imageCount = Number(trimmed.match(/\d+/)?.[0] ?? 0);
      continue;
    }
    if (trimmed.startsWith("De dónde vienen los adjuntos:")) continue;
    if (trimmed.startsWith("Archivos adjuntos (ábrelos con Read):")) {
      result.files.push(...listLines(trimmed));
      continue;
    }
    if (trimmed.startsWith(CHECKLIST_NOTE_HEADER)) {
      for (const line of trimmed.split("\n").slice(1)) {
        const match = /^-\s*\[([ xX])\]\s*(.*?)(?:\s+—\s+lo desmarqué)?$/.exec(line.trim());
        if (match) result.checklist.push({ text: match[2] ?? "", isDone: match[1] !== " " });
      }
      continue;
    }
    if (trimmed.startsWith("Referencias de diseño elegidas")) {
      result.references.push(...listLines(trimmed));
      continue;
    }
    if (trimmed.split("\n").every((line) => line.startsWith(">")) && !kept.length) {
      result.quotes.push(
        trimmed
          .split("\n")
          .map((line) => line.replace(/^>\s?/, ""))
          .join("\n"),
      );
      continue;
    }
    kept.push(block);
  }
  result.text = kept.join("\n\n").trim();
  return result;
};
