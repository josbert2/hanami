import { TABLE_TITLE_MAX_CHARS } from "../thread-constants";
import { escapeHtml } from "../utils/escape-html";
import { scanChecklists } from "../checklist/checklist-parse";
import { checklistHtml, checklistListHtml } from "./checklist-html";
import { codeBlockHtml } from "./code-block-html";
import { fileRowsHtml, startsWithFileChip } from "./file-chip-html";
import { inlineMarkdown } from "./inline-markdown";
import { TABLE_SEPARATOR, tableCells, tableHtml } from "./table-html";

interface OpenList {
  tag: "ul" | "ol";
  items: string[];
}

// Small Markdown: escaped first, then blocks (code, tables, headings, lists, rules, paragraphs) and inline marks.
// In the thread (asCards) a task list or plan is a compact card whose list lives in the plan panel; elsewhere it shows whole.
export const renderMarkdown = (source: string, asCards = false) => {
  const blocks: string[] = [];
  const lines = escapeHtml(source).split("\n");
  // Task lists and phases are found on the raw text (escaping keeps the lines) and become checklist frames.
  const checklistAt = new Map(scanChecklists(source).map((block, blockIndex) => [block.start, { block, blockIndex }]));
  let paragraph: string[] = [];
  const openList: { current: OpenList | null } = { current: null };
  // Two or more lines in a row that each start with a file chip leave the paragraph as a file card.
  const flushParagraph = () => {
    const html = paragraph.map((line) => inlineMarkdown(line));
    let text: string[] = [];
    for (let start = 0; start < html.length; ) {
      let end = start;
      while (end < html.length && startsWithFileChip(html[end] ?? "")) end++;
      if (end - start >= 2) {
        if (text.length) blocks.push(`<p>${text.join("<br>")}</p>`);
        text = [];
        blocks.push(fileRowsHtml(html.slice(start, end)));
        start = end;
      } else {
        text.push(...html.slice(start, Math.max(end, start + 1)));
        start = Math.max(end, start + 1);
      }
    }
    if (text.length) blocks.push(`<p>${text.join("<br>")}</p>`);
    paragraph = [];
  };
  const flushList = () => {
    const list = openList.current;
    const items = list?.items.map((item) => inlineMarkdown(item)) ?? [];
    if (list && list.tag === "ul" && items.length >= 2 && items.every(startsWithFileChip)) blocks.push(fileRowsHtml(items));
    else if (list) blocks.push(`<${list.tag}>${items.map((item) => `<li>${item}</li>`).join("")}</${list.tag}>`);
    openList.current = null;
  };
  for (let index = 0; index < lines.length; index++) {
    const line = lines[index] ?? "";
    const checklist = checklistAt.get(index);
    if (checklist) {
      flushParagraph();
      flushList();
      blocks.push(asCards ? checklistHtml(checklist.block, checklist.blockIndex) : checklistListHtml(checklist.block));
      index = checklist.block.end - 1;
      continue;
    }
    // Fences can come indented under a list item ("3. Pega esto:" then an indented ```): the indent is dropped from
    // every code line so the block isn't left as loose backticks around the text.
    const fence = /^( {0,8})```/.exec(line);
    if (fence) {
      flushParagraph();
      flushList();
      const indent = fence[1]?.length ?? 0;
      const language = line.trim().slice(3).trim().toLowerCase();
      const code: string[] = [];
      index++;
      while (index < lines.length && !/^ {0,8}```/.test(lines[index] ?? "")) {
        const codeLine = lines[index++] ?? "";
        code.push(codeLine.slice(Math.min(indent, codeLine.length - codeLine.trimStart().length)));
      }
      blocks.push(codeBlockHtml(code.join("\n"), language));
      continue;
    }
    const nextLine = lines[index + 1] ?? "";
    if (line.includes("|") && TABLE_SEPARATOR.test(nextLine) && nextLine.includes("-")) {
      // A single short line just above it (no period at the end) is the table's title, not a paragraph.
      const onlyLine = paragraph.length === 1 ? (paragraph[0] ?? "") : "";
      const title = onlyLine && onlyLine.length <= TABLE_TITLE_MAX_CHARS && !/[.:;!?]$/.test(onlyLine.trim()) ? onlyLine.trim() : "";
      if (title) paragraph = [];
      flushParagraph();
      flushList();
      const rows = [tableCells(line)];
      index += 2;
      while (index < lines.length && (lines[index] ?? "").includes("|") && (lines[index] ?? "").trim()) rows.push(tableCells(lines[index++] ?? ""));
      index--;
      blocks.push(tableHtml(rows, title));
      continue;
    }
    const heading = /^(#{1,3})\s+(.*)$/.exec(line);
    const bullet = /^\s*[-*]\s+(.*)$/.exec(line);
    const numbered = /^\s*\d+[.)]\s+(.*)$/.exec(line);
    if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(line)) {
      flushParagraph();
      flushList();
      blocks.push("<hr>");
    } else if (heading) {
      flushParagraph();
      flushList();
      blocks.push(`<h3 data-level="${heading[1]?.length ?? 3}">${inlineMarkdown(heading[2] ?? "")}</h3>`);
    } else if (bullet || numbered) {
      flushParagraph();
      const tag = bullet ? "ul" : "ol";
      if (openList.current?.tag !== tag) {
        flushList();
        openList.current = { tag, items: [] };
      }
      openList.current.items.push((bullet ?? numbered)?.[1] ?? "");
    } else if (!line.trim()) {
      flushParagraph();
      flushList();
    } else {
      flushList();
      paragraph.push(line);
    }
  }
  flushParagraph();
  flushList();
  return blocks.join("");
};
