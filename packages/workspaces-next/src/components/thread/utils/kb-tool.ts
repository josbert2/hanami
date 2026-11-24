import type { ToolItem } from "../thread-types";

// Herramientas que tocan la base de conocimiento (~/.local/share/lens-workspaces/kb, con su llms.txt): en el hilo se
// leen como «Consultando conocimiento» / «Consultó conocimiento», o «Guardando en / Guardó en conocimiento» si
// escriben un artículo. El detalle es el título del artículo o lo que se buscó, cuando sale fácil del input.
export interface KbToolLabel {
  doing: string;
  done: string;
  detail: string;
}

const KB_PATH = /lens-workspaces[\\/]kb(?=[\\/"'\s]|$)/;
const KB_FILE = /lens-workspaces[\\/]kb[\\/]([^\s"'|;&>]+)/g;
const WRITE_TOOLS = new Set(["Write", "Edit", "MultiEdit", "NotebookEdit"]);
// «cat > …/kb/x.md», «tee …/kb/x.md», «>> …/kb/x.md».
const BASH_WRITE = /(?:>>?|\btee\s+(?:-a\s+)?)\s*["']?\S*lens-workspaces[\\/]kb[\\/][^\s"']+\.md/;
const BASH_SEARCH = /\b(?:rg|grep)\s+(?:-{1,2}[\w-]+(?:[ =]\d+)?\s+)*(?:(["'])(.+?)\1|([^\s-][^\s]*))/;

const SAVE: Omit<KbToolLabel, "detail"> = { doing: "Guardando en conocimiento", done: "Guardó en conocimiento" };
const READ: Omit<KbToolLabel, "detail"> = { doing: "Consultando conocimiento", done: "Consultó conocimiento" };

const inputText = (tool: ToolItem) => {
  try {
    return `${JSON.stringify(tool.input ?? {})} ${tool.summary ?? ""}`;
  } catch {
    return tool.summary ?? "";
  }
};

// «como-desplegar.md» → «Como desplegar»; el índice llms.txt → «índice».
const articleName = (path: string) => {
  const file = path.split(/[\\/]/).at(-1) ?? "";
  if (file === "llms.txt") return "índice";
  const name = file.replace(/\.md$/, "").replaceAll(/[-_]+/g, " ").trim();
  return name ? `${name[0]!.toUpperCase()}${name.slice(1)}` : "";
};

// El título del artículo que se escribe: el `title:` del frontmatter o el primer «# ».
const titleOf = (content: unknown) => {
  const text = typeof content === "string" ? content : "";
  return text.match(/^title:\s*["']?(.+?)["']?\s*$/m)?.[1] ?? text.match(/^#\s+(.+)$/m)?.[1]?.trim() ?? "";
};

const lastKbFile = (text: string) => [...text.matchAll(KB_FILE)].map((match) => match[1] ?? "").filter((file) => /\.(md|txt)$/.test(file)).at(-1) ?? "";

export const kbTool = (tool: ToolItem): KbToolLabel | null => {
  const text = inputText(tool);
  if (!KB_PATH.test(text)) return null;
  const input = tool.input ?? {};
  const filePath = typeof input.file_path === "string" ? input.file_path : "";
  if (WRITE_TOOLS.has(tool.name) && filePath.endsWith(".md")) return { ...SAVE, detail: titleOf(input.content) || articleName(filePath) };
  if (tool.name === "Bash") {
    const command = String(input.command ?? "");
    if (BASH_WRITE.test(command)) return { ...SAVE, detail: articleName(lastKbFile(command)) };
    const search = command.match(BASH_SEARCH);
    return { ...READ, detail: search?.[2] ?? search?.[3] ?? articleName(lastKbFile(command)) };
  }
  if ((tool.name === "Grep" || tool.name === "Glob") && typeof input.pattern === "string") return { ...READ, detail: input.pattern };
  return { ...READ, detail: articleName(filePath || lastKbFile(text)) };
};
