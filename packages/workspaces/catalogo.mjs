// The component catalog: the React pieces the mockups are built from, one folder per workspace
// (~/.cache/agentation/catalogo/<workspace>/<Nombre>.tsx). Mockups import them with "@catalogo/<workspace>/<Nombre>",
// so an agent reuses and improves a piece instead of drawing it again. Each file opens with a /** … */ comment that
// says what it is; an `Ejemplo` export is what the catalog view shows.
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { reactPage } from "./react-page.mjs";

export const CATALOG_DIRECTORY = join(homedir(), ".cache", "agentation", "catalogo");
const MOCKUPS_DIRECTORY = join(homedir(), ".cache", "agentation", "mockups");
const NAME_PATTERN = /^[\w-]+$/;

// "React Scan Lens" → "react-scan-lens": the folder a workspace's components go in.
export const workspaceSlug = (name) =>
  String(name ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

const headerOf = (source) => {
  const block = source.match(/^\s*\/\*\*([\s\S]*?)\*\//)?.[1] ?? "";
  const lines = block.split("\n").map((line) => line.replace(/^\s*\*\s?/, "").trim());
  const tag = (name) => lines.find((line) => line.startsWith(`@${name} `))?.slice(name.length + 2).trim() || undefined;
  return { description: lines.filter((line) => line && !line.startsWith("@")).join(" "), origin: tag("origen") };
};

// Which mockups import each component, read from their source.
const usageIndex = () => {
  const usage = new Map();
  if (!existsSync(MOCKUPS_DIRECTORY)) return usage;
  for (const mockupId of readdirSync(MOCKUPS_DIRECTORY)) {
    const source = join(MOCKUPS_DIRECTORY, mockupId, "mockup.tsx");
    if (!existsSync(source)) continue;
    for (const match of readFileSync(source, "utf8").matchAll(/["']@catalogo\/([\w-]+)\/([\w-]+)(?:\.tsx)?["']/g)) {
      const key = `${match[1]}/${match[2]}`;
      usage.set(key, [...(usage.get(key) ?? []), mockupId]);
    }
  }
  return usage;
};

export const listCatalog = () => {
  mkdirSync(CATALOG_DIRECTORY, { recursive: true });
  const usage = usageIndex();
  return readdirSync(CATALOG_DIRECTORY, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && NAME_PATTERN.test(entry.name))
    .map((entry) => {
      const directory = join(CATALOG_DIRECTORY, entry.name);
      const components = readdirSync(directory)
        .filter((file) => file.endsWith(".tsx") && !file.startsWith("_"))
        .map((file) => {
          const filePath = join(directory, file);
          const source = readFileSync(filePath, "utf8");
          const name = file.slice(0, -".tsx".length);
          const { description, origin } = headerOf(source);
          return {
            name,
            description,
            origin,
            importPath: `@catalogo/${entry.name}/${name}`,
            file: filePath,
            hasExample: /export\s+(?:function|const)\s+Ejemplo\b/.test(source),
            usedIn: usage.get(`${entry.name}/${name}`) ?? [],
            updatedAt: statSync(filePath).mtimeMs,
          };
        })
        .sort((first, second) => first.name.localeCompare(second.name));
      return { workspace: entry.name, components };
    })
    .filter((group) => group.components.length)
    .sort((first, second) => first.workspace.localeCompare(second.workspace));
};

export const componentFile = (workspace, name) => {
  if (!NAME_PATTERN.test(workspace) || !NAME_PATTERN.test(name)) throw new Error("Componente inválido");
  const filePath = join(CATALOG_DIRECTORY, workspace, `${name}.tsx`);
  if (!existsSync(filePath)) throw new Error("No existe ese componente");
  return filePath;
};

// The page that shows a component alone: its Ejemplo, or the component itself when it has none.
export const componentPage = (workspace, name) => reactPage({ file: componentFile(workspace, name), title: `${name} · ${workspace}`, exportName: "Ejemplo" });
