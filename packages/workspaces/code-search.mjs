// Buscador de código (mockup manual-20261117-1000-buscador-codigo B): «Mis repos» is ripgrep over every workspace's
// folder, «GitHub» is GitHub's code search with the user's gh login. Both answer the same shape: files with their
// hunks, plus how many hits each repo and each top folder has (the filters on the left, like grep.app). The agent's
// tool (buscar_codigo) is the same search squeezed into a few lines, and only attached when the user turns it on.
import { execFile, spawn } from "node:child_process";
import { existsSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
import { homedir } from "node:os";
import { join, relative } from "node:path";
import { createSdkMcpServer, tool } from "@anthropic-ai/claude-agent-sdk";

const { z } = await import(pathToFileURL(createRequire(import.meta.resolve("@anthropic-ai/claude-agent-sdk")).resolve("zod")).href);

const CONTEXT_LINES = 2;
const LINE_MAX_CHARS = 300;
const MATCHES_PER_FILE = 12;
const FILES_SHOWN = 60;
// Past this many hits the search stops reading: the counts say "5.000+" and nothing slows down.
const MATCHES_COUNTED = 5000;
const SEARCH_TIMEOUT_MS = 15_000;
const CACHE_TTL_MS = 60_000;
const CACHE_SIZE = 30;
const GITHUB_PER_PAGE = 50;
// The agent's answer: a summary and this many lines, each cut short, so a search costs a few hundred tokens.
const AGENT_LINES = 12;
const AGENT_LINE_CHARS = 160;
const AGENT_FACETS = 5;

// Built or vendored code (bundles, minified files, lockfiles): never what you're looking for, even when committed.
const SKIPPED_GLOBS = ["!**/dist/**", "!**/build/**", "!**/build_*/**", "!**/.next/**", "!**/out/**", "!**/vendor/**", "!**/public/build/**", "!*.min.*", "!*.map", "!*-lock.*", "!*.lock", "!pnpm-lock.yaml"];
// A line this long is a bundle or minified code: the file is dropped.
const MINIFIED_LINE_CHARS = 1000;
const LANGUAGE_GLOBS = {
  ts: ["*.ts", "*.tsx", "*.mts", "*.cts"],
  js: ["*.js", "*.jsx", "*.mjs", "*.cjs"],
  css: ["*.css", "*.scss"],
  php: ["*.php"],
  py: ["*.py"],
  go: ["*.go"],
  rust: ["*.rs"],
  md: ["*.md", "*.mdx"],
  json: ["*.json"],
  html: ["*.html", "*.astro", "*.vue", "*.svelte"],
};
const GITHUB_LANGUAGES = { ts: "TypeScript", js: "JavaScript", css: "CSS", php: "PHP", py: "Python", go: "Go", rust: "Rust", md: "Markdown", json: "JSON", html: "HTML" };
export const CODE_SEARCH_LANGUAGES = Object.keys(LANGUAGE_GLOBS);

// ripgrep: on PATH when installed; otherwise the copy inside Claude Code's binary, which runs as rg when called so.
const ripgrep = (() => {
  for (const directory of (process.env.PATH ?? "").split(":")) if (directory && existsSync(join(directory, "rg"))) return { file: join(directory, "rg"), argv0: "rg" };
  const versions = join(homedir(), ".local", "share", "claude", "versions");
  try {
    const latest = readdirSync(versions).sort((a, b) => a.localeCompare(b, undefined, { numeric: true })).at(-1);
    if (latest) return { file: join(versions, latest), argv0: "rg" };
  } catch {}
  return { file: "rg", argv0: "rg" };
})();

const cache = new Map();
const cached = async (key, run) => {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CACHE_TTL_MS) return hit.value;
  const value = await run();
  cache.set(key, { at: Date.now(), value });
  if (cache.size > CACHE_SIZE) cache.delete(cache.keys().next().value);
  return value;
};

const topFolder = (path) => (path.includes("/") ? `${path.split("/")[0]}/` : "(raíz)");
const countInto = (counts, key, amount = 1) => counts.set(key, (counts.get(key) ?? 0) + amount);
const sortedFacets = (counts) => [...counts].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count);
const cut = (text, max) => (text.length > max ? `${text.slice(0, max)}…` : text);

// rg --json: "match" and "context" lines in order per file; lines next to each other make one hunk.
const searchLocal = ({ query, isRegex, repo, path, lang }, workspaces) =>
  new Promise((resolvePromise, reject) => {
    // One folder once: several workspaces can share a folder or sit inside another one's, and ripgrep would read it twice.
    const roots = (workspace) => `${workspace.path.replace(/\/+$/, "")}/`;
    const named = workspaces.filter((workspace) => workspace.path && existsSync(workspace.path) && (!repo || workspace.name === repo));
    const targets = named.filter((workspace, index) => !named.some((other, otherIndex) => (roots(other) === roots(workspace) ? otherIndex < index : roots(workspace).startsWith(roots(other)))));
    if (!targets.length) return resolvePromise({ total: 0, isCapped: false, files: [], repos: [], paths: [] });
    const args = ["--json", "--smart-case", "-C", String(CONTEXT_LINES), "--max-filesize", "1M", "--max-count", "200", ...SKIPPED_GLOBS.flatMap((glob) => ["--glob", glob])];
    if (!isRegex) args.push("--fixed-strings");
    for (const glob of LANGUAGE_GLOBS[lang] ?? []) args.push("--glob", glob);
    if (path) args.push("--glob", `**/${path.replace(/^\/+/, "")}${path.endsWith("/") ? "**" : "*"}`);
    args.push("--", query, ...targets.map((workspace) => workspace.path));
    const child = spawn(ripgrep.file, args, { argv0: ripgrep.argv0, stdio: ["ignore", "pipe", "pipe"] });
    const byRoot = targets.map((workspace) => ({ workspace, root: `${workspace.path.replace(/\/+$/, "")}/` }));
    const repos = new Map();
    const paths = new Map();
    const files = [];
    let total = 0;
    let isCapped = false;
    let current = null;
    let buffer = "";
    let errorText = "";
    const timer = setTimeout(() => child.kill(), SEARCH_TIMEOUT_MS);
    const ownerOf = (filePath) => byRoot.find((entry) => filePath.startsWith(entry.root));
    const handle = (event) => {
      if (event.type === "begin") {
        const owner = ownerOf(event.data.path.text ?? "");
        current = owner ? { repo: owner.workspace.name, workspaceId: owner.workspace.id, path: relative(owner.workspace.path, event.data.path.text), hunks: [], matches: 0, lastLine: -10 } : null;
        return;
      }
      if (!current) return;
      if (event.type === "match" || event.type === "context") {
        const lineNumber = event.data.line_number;
        const text = (event.data.lines.text ?? "").replace(/\r?\n$/, "");
        if (text.length > MINIFIED_LINE_CHARS) current.isMinified = true;
        if (current.isMinified) return;
        // ripgrep counts bytes; the browser marks characters (a line with «ñ» or «ó» would shift the mark).
        const bytes = Buffer.from(text);
        const charAt = (byteOffset) => bytes.subarray(0, byteOffset).toString().length;
        const ranges = event.type === "match" ? event.data.submatches.map((submatch) => [charAt(submatch.start), charAt(submatch.end)]) : [];
        if (event.type === "match") {
          current.matches += 1;
          total += 1;
        }
        if (current.matches > MATCHES_PER_FILE && event.type === "context") return;
        if (current.matches > MATCHES_PER_FILE) return;
        if (lineNumber !== current.lastLine + 1) current.hunks.push([]);
        current.hunks.at(-1).push({ n: lineNumber, text: cut(text, LINE_MAX_CHARS), ranges });
        current.lastLine = lineNumber;
        if (total >= MATCHES_COUNTED && !isCapped) {
          isCapped = true;
          child.kill();
        }
        return;
      }
      if (event.type === "end") {
        if (current.isMinified) total -= current.matches;
        if (current.matches && !current.isMinified) {
          countInto(repos, current.repo, current.matches);
          countInto(paths, topFolder(current.path), current.matches);
          if (files.length < FILES_SHOWN) {
            // Context-only hunks (around matches past the per-file cap) are dropped.
            current.hunks = current.hunks.filter((hunk) => hunk.some((line) => line.ranges.length));
            const { lastLine, isMinified, ...file } = current;
            files.push(file);
          }
        }
        current = null;
      }
    };
    child.stdout.on("data", (chunk) => {
      buffer += chunk;
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";
      for (const line of lines) {
        try {
          handle(JSON.parse(line));
        } catch {}
      }
    });
    child.stderr.on("data", (chunk) => {
      errorText += chunk;
    });
    child.on("error", (error) => {
      clearTimeout(timer);
      reject(new Error(`No pude correr ripgrep: ${error.message}`));
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      // 1 = nothing found; 2 with results = some files couldn't be read, still a good answer.
      if (code === 2 && !total && /regex/i.test(errorText)) return reject(Object.assign(new Error("La expresión regular no es válida."), { status: 400 }));
      resolvePromise({ total, isCapped, files, repos: sortedFacets(repos), paths: sortedFacets(paths) });
    });
  });

const ghApi = (args) =>
  new Promise((resolvePromise, reject) => {
    execFile("gh", ["api", ...args], { maxBuffer: 20 * 1024 * 1024, timeout: SEARCH_TIMEOUT_MS }, (error, stdout, stderr) => {
      if (error) {
        const message = String(stderr || error.message);
        if (/rate limit/i.test(message)) return reject(Object.assign(new Error("GitHub pide esperar un minuto: su búsqueda de código permite unas 10 por minuto."), { status: 429 }));
        if (/auth|login|401/i.test(message)) return reject(Object.assign(new Error("Falta iniciar sesión en GitHub: corre «gh auth login»."), { status: 400 }));
        return reject(new Error(message.trim().split("\n")[0] || "GitHub no respondió."));
      }
      try {
        resolvePromise(JSON.parse(stdout));
      } catch {
        reject(new Error("GitHub respondió algo que no entiendo."));
      }
    });
  });

// GitHub's code search: no regex and no line numbers, but every public repo. Its fragments become one hunk each,
// with the matched words marked. The repo and folder counts come from the page that came back.
const searchGithub = async ({ query, repo, org, path, lang }) => {
  const qualifiers = [query.includes(" ") && !query.startsWith('"') ? `"${query}"` : query];
  if (repo) qualifiers.push(`repo:${repo}`);
  if (org) qualifiers.push(`org:${org}`);
  if (path) qualifiers.push(`path:${path}`);
  if (GITHUB_LANGUAGES[lang]) qualifiers.push(`language:${GITHUB_LANGUAGES[lang]}`);
  const data = await ghApi(["-X", "GET", "search/code", "-H", "Accept: application/vnd.github.text-match+json", "-f", `q=${qualifiers.join(" ")}`, "-f", `per_page=${GITHUB_PER_PAGE}`]);
  const repos = new Map();
  const paths = new Map();
  const files = (data.items ?? []).map((item) => {
    countInto(repos, item.repository.full_name);
    countInto(paths, topFolder(item.path));
    return {
      repo: item.repository.full_name,
      path: item.path,
      url: item.html_url,
      hunks: (item.text_matches ?? []).map((match) => {
        let offset = 0;
        return match.fragment.split("\n").map((text) => {
          const start = offset;
          offset += text.length + 1;
          const ranges = (match.matches ?? []).map((hit) => [hit.indices[0] - start, hit.indices[1] - start]).filter(([from, to]) => to > 0 && from < text.length).map(([from, to]) => [Math.max(0, from), Math.min(text.length, to)]);
          return { n: null, text: cut(text, LINE_MAX_CHARS), ranges };
        });
      }),
    };
  });
  return { total: data.total_count ?? files.length, isCapped: false, files, repos: sortedFacets(repos), paths: sortedFacets(paths) };
};

const cleanParams = (params) => ({
  query: String(params.query ?? "").slice(0, 500),
  scope: params.scope === "github" ? "github" : "local",
  isRegex: params.isRegex === true || params.isRegex === "1",
  repo: String(params.repo ?? "").trim(),
  org: String(params.org ?? "").trim(),
  path: String(params.path ?? "").trim(),
  lang: LANGUAGE_GLOBS[params.lang] ? params.lang : "",
});

export const searchCode = async (rawParams, workspaces) => {
  const params = cleanParams(rawParams);
  if (!params.query.trim()) return { total: 0, isCapped: false, files: [], repos: [], paths: [] };
  return cached(JSON.stringify(params), () => (params.scope === "github" ? searchGithub(params) : searchLocal(params, workspaces)));
};

// The agent's version: the same search as a few short lines, file:line and the matching line, plus where else it hit.
const agentText = (result, params) => {
  if (!result.total) return `Sin resultados para «${params.query}».`;
  const lines = [];
  for (const file of result.files) {
    for (const hunk of file.hunks) {
      for (const line of hunk) {
        if (!line.ranges.length || lines.length >= AGENT_LINES) continue;
        lines.push(`${file.repo}/${file.path}${line.n ? `:${line.n}` : ""}: ${cut(line.text.trim(), AGENT_LINE_CHARS)}`);
      }
    }
  }
  const where = result.repos.slice(0, AGENT_FACETS).map((facet) => `${facet.name} (${facet.count})`).join(", ");
  return [`${result.total}${result.isCapped ? "+" : ""} resultados. Más en: ${where}.`, ...lines, result.total > lines.length ? "Acota con repo, path o lang para ver otros." : ""].filter(Boolean).join("\n");
};

export const codeSearchServer = (workspaces, isGithubOn) =>
  createSdkMcpServer({
    name: "codigo",
    version: "1.0.0",
    tools: [
      tool(
        "buscar_codigo",
        "Busca código en los otros repos del usuario (local) o en GitHub público, para copiar cómo ya se resolvió algo. En el repo actual usa Grep. Responde pocas líneas: acota con repo, path o lang.",
        {
          query: z.string().describe("Texto o regex"),
          donde: z.enum(["local", "github"]).optional().describe("local = repos del usuario (por defecto); github = todo GitHub público, sin regex"),
          regex: z.boolean().optional(),
          repo: z.string().optional().describe("local: nombre del workspace; github: owner/repo"),
          org: z.string().optional().describe("solo github"),
          path: z.string().optional().describe("carpeta o archivo, ej. src/components/"),
          lang: z.enum(CODE_SEARCH_LANGUAGES).optional(),
        },
        async ({ query, donde, regex, repo, org, path, lang }) => {
          if (donde === "github" && !isGithubOn()) return { content: [{ type: "text", text: "El usuario apagó GitHub en el buscador: busca en local." }] };
          const params = { query, scope: donde === "github" ? "github" : "local", isRegex: regex === true, repo, org, path, lang };
          try {
            return { content: [{ type: "text", text: agentText(await searchCode(params, workspaces()), params) }] };
          } catch (error) {
            return { content: [{ type: "text", text: `No pude buscar: ${error.message}` }], isError: true };
          }
        },
      ),
    ],
  });
