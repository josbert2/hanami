const FILE_COLORS: Record<string, string> = { ts: "#3b9eff", tsx: "#3b9eff", js: "#f5d76e", jsx: "#f5d76e", mjs: "#f5d76e", cjs: "#f5d76e", css: "#f472b6", scss: "#f472b6", php: "#a78bfa", py: "#3dd68c", json: "#f5a524", md: "#a3a3a3", mdx: "#a3a3a3", html: "#ff8d97", htm: "#ff8d97", vue: "#3dd68c", svelte: "#ff8d97", sql: "#22d3ee", sh: "#c6f432", yml: "#ff8d97", yaml: "#ff8d97" };
const DEFAULT_FILE_COLOR = "#a3a3a3";

export const fileChipHtml = (path: string) => {
  const name = path.split("/").pop() ?? path;
  const extension = (name.split(".").pop() ?? "").toLowerCase();
  const color = FILE_COLORS[extension] ?? DEFAULT_FILE_COLOR;
  return `<button type="button" class="file-chip" data-file-chip="${path}" data-tip="${path}" style="--file: ${color}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><path d="M14 2v6h6"></path></svg><span class="file-chip-ext">${extension}</span><span class="file-chip-name">${name}</span></button>`;
};
