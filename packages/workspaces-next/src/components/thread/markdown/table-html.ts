import { COPY_ICON_HTML } from "./copy-icon";
import { inlineMarkdown } from "./inline-markdown";

export const TABLE_SEPARATOR = /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/;

export const tableCells = (line: string) =>
  line
    .trim()
    .replace(/^\|/, "")
    .replace(/\|$/, "")
    .split("|")
    .map((cell) => cell.trim());

const plainText = (escaped: string) => escaped.replace(/`/g, "").replace(/\*\*/g, "");
const tableCellHtml = (cell: string) => inlineMarkdown(cell).replace(/&quot;(.{2,}?)&quot;/g, '<q class="md-q">$1</q>');
const tableLabelHtml = (cell: string) => {
  const step = /^(\d+)\.\s+(.*?)(?:\s*\(([^)]+)\))?$/.exec(cell);
  if (!step) return `<span class="md-label">${tableCellHtml(cell)}</span>`;
  return `<span class="md-step">${step[1]}</span><span class="md-label">${tableCellHtml(step[2] ?? "")}${step[3] ? `<small>${tableCellHtml(step[3])}</small>` : ""}</span>`;
};

export const tableHtml = (rows: string[][], title: string) => {
  const [head = [], ...body] = rows;
  const cellOf = (row: string[], index: number) => row[index] ?? "";
  const headHtml = head.map((name, index) => `<th data-md="${name}"${index === 0 ? ' class="is-label"' : ""}>${inlineMarkdown(name)}</th>`).join("");
  const bodyHtml = body
    .map(
      (row) =>
        `<tr>${head
          .map(
            (name, index) =>
              `<td data-md="${cellOf(row, index)}" data-label="${plainText(name)}"${index === 0 ? ' class="is-label"' : ""}>${index === 0 ? tableLabelHtml(cellOf(row, index)) : tableCellHtml(cellOf(row, index))}</td>`,
          )
          .join("")}</tr>`,
    )
    .join("");
  return `<div class="md-table" style="--md-cols: ${head.length}">
    <div class="md-table-head">${title ? `<span class="md-table-title">${inlineMarkdown(title)}</span>` : ""}<span class="md-table-count">${body.length} ${body.length === 1 ? "fila" : "filas"}</span><button type="button" class="code-copy md-table-copy" data-copy-table>${COPY_ICON_HTML}<span>Copiar</span></button></div>
    <div class="md-table-scroll"><table>
      <thead><tr>${headHtml}</tr></thead>
      <tbody>${bodyHtml}</tbody>
    </table></div>
  </div>`;
};
