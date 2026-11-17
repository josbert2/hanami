import { useQuery } from "@tanstack/react-query";
import { type ReactNode, useDeferredValue, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { promptElement } from "@/components/composer/utils/prompt-element";
import { serverSettingsQuery } from "@/components/settings/general/general-queries";
import { highlightCode } from "@/components/thread/utils/highlight-code";
import { codeSearchQuery } from "./code-search-queries";
import { useCodeSearchStore } from "./code-search-store";
import type { CodeSearchFacet, CodeSearchFile, CodeSearchLine, CodeSearchScope } from "./code-search-types";
import "@/styles/code-search.css";

const LANGUAGES = [
  { id: "", label: "Todo" },
  { id: "ts", label: "TypeScript" },
  { id: "js", label: "JavaScript" },
  { id: "css", label: "CSS" },
  { id: "php", label: "PHP" },
  { id: "py", label: "Python" },
  { id: "html", label: "HTML / Astro" },
  { id: "md", label: "Markdown" },
];
const FACETS_SHOWN = 40;
const numberFormat = new Intl.NumberFormat("es-CL");

// One line with the code colors of the chat's blocks and the matches marked on top.
const CodeLine = ({ line }: { line: CodeSearchLine }) => {
  const parts: ReactNode[] = [];
  let offset = 0;
  for (const token of highlightCode(line.text)) {
    const tokenEnd = offset + token.text.length;
    let cursor = offset;
    const cuts = line.ranges.filter(([from, to]) => to > offset && from < tokenEnd);
    for (const [from, to] of cuts) {
      const start = Math.max(from, offset);
      const end = Math.min(to, tokenEnd);
      if (start > cursor) parts.push(<span key={`${cursor}`} className={token.kind ? `tok-${token.kind}` : undefined}>{line.text.slice(cursor, start)}</span>);
      parts.push(<mark key={`m${start}`} className={token.kind ? `tok-${token.kind}` : undefined}>{line.text.slice(start, end)}</mark>);
      cursor = end;
    }
    if (cursor < tokenEnd) parts.push(<span key={`${cursor}`} className={token.kind ? `tok-${token.kind}` : undefined}>{line.text.slice(cursor, tokenEnd)}</span>);
    offset = tokenEnd;
  }
  return (
    <div className={`code-search-line${line.ranges.length ? " is-hit" : ""}`}>
      <span className="code-search-n">{line.n ?? ""}</span>
      <code>{parts.length ? parts : " "}</code>
    </div>
  );
};

// What «Adjuntar» puts in the composer: where it's from and the hunk as a fenced block.
const attachText = (file: CodeSearchFile, hunk: CodeSearchLine[]) => {
  const first = hunk.find((line) => line.n)?.n;
  const where = `${file.repo}/${file.path}${first ? `:${first}` : ""}`;
  const language = file.path.split(".").pop() ?? "";
  return `${file.url ?? where}\n\`\`\`${language}\n${hunk.map((line) => line.text).join("\n")}\n\`\`\`\n`;
};

const attachToComposer = (text: string) => {
  const prompt = promptElement();
  if (!prompt) return;
  const setValue = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")?.set;
  setValue?.call(prompt, `${prompt.value}${prompt.value && !prompt.value.endsWith("\n") ? "\n" : ""}${text}`);
  prompt.dispatchEvent(new Event("input", { bubbles: true }));
  // Back to the composer with the snippet in it, ready to ask about it.
  useCodeSearchStore.getState().close();
  requestAnimationFrame(() => prompt.focus());
};

const FacetList = ({ title, facets, selected, onPick }: { title: string; facets: CodeSearchFacet[]; selected: string; onPick: (name: string) => void }) => {
  const [filter, setFilter] = useState("");
  const shown = facets.filter((facet) => facet.name.toLowerCase().includes(filter.trim().toLowerCase())).slice(0, FACETS_SHOWN);
  return (
    <div className="code-search-facet">
      <b>{title}</b>
      <input value={filter} placeholder={`Filtrar ${title.toLowerCase()}…`} onChange={(event) => setFilter(event.target.value)} />
      {shown.map((facet) => (
        <button type="button" key={facet.name} aria-pressed={facet.name === selected} onClick={() => onPick(facet.name === selected ? "" : facet.name)}>
          <span>{facet.name}</span>
          <small>{numberFormat.format(facet.count)}</small>
        </button>
      ))}
      {!shown.length ? <span className="code-search-muted">Nada que filtrar.</span> : null}
    </div>
  );
};

const FileCard = ({ file }: { file: CodeSearchFile }) => (
  <article className="code-search-file">
    <header>
      <b>{file.repo}</b>
      {file.url ? (
        <a href={file.url} target="_blank" rel="noreferrer">
          {file.path}
        </a>
      ) : (
        <span>{file.path}</span>
      )}
      <button type="button" className="code-search-copy" data-tip="Copiar ruta" onClick={() => void navigator.clipboard.writeText(file.path)}>
        Copiar ruta
      </button>
    </header>
    {file.hunks.map((hunk, index) => (
      <div className="code-search-hunk" key={index}>
        {hunk.map((line, lineIndex) => (
          <CodeLine key={lineIndex} line={line} />
        ))}
        <button type="button" className="code-search-attach" onClick={() => attachToComposer(attachText(file, hunk))}>
          Adjuntar
        </button>
      </div>
    ))}
  </article>
);

// The big view, like grep.app: the query on top, the repo and folder counts on the left, files with their hunks on the
// right. Ctrl/⌘ ⇧ F opens it from anywhere; Esc closes it.
export const CodeSearchDialog = () => {
  const isOpen = useCodeSearchStore((state) => state.isOpen);
  const isGithubOn = useQuery(serverSettingsQuery).data?.codeSearch?.github !== false;
  const [query, setQuery] = useState("");
  const [scope, setScope] = useState<CodeSearchScope>("local");
  const [isRegex, setIsRegex] = useState(false);
  const [repo, setRepo] = useState("");
  const [path, setPath] = useState("");
  const [lang, setLang] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  // GitHub allows ~10 searches a minute: it waits for the query to settle more than the local one does.
  const settled = useDeferredValue(query);
  const [typed, setTyped] = useState("");
  useEffect(() => {
    const timer = setTimeout(() => setTyped(settled), scope === "github" ? 700 : 200);
    return () => clearTimeout(timer);
  }, [settled, scope]);
  const effectiveScope = scope === "github" && !isGithubOn ? "local" : scope;
  const search = useQuery({ ...codeSearchQuery({ query: typed, scope: effectiveScope, isRegex: effectiveScope === "local" && isRegex, repo, path, lang }), enabled: isOpen && typed.trim().length >= 2 });

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.shiftKey && event.key.toLowerCase() === "f") {
        event.preventDefault();
        useCodeSearchStore.getState().open();
      }
      if (event.key === "Escape" && useCodeSearchStore.getState().isOpen) useCodeSearchStore.getState().close();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);
  useEffect(() => {
    if (isOpen) requestAnimationFrame(() => inputRef.current?.select());
  }, [isOpen]);

  const pickScope = (next: CodeSearchScope) => {
    setScope(next);
    setRepo("");
    setPath("");
  };

  if (!isOpen) return null;
  const result = search.data;
  return createPortal(
    <div className="code-search-backdrop" onPointerDown={(event) => event.target === event.currentTarget && useCodeSearchStore.getState().close()}>
      <section className="code-search" role="dialog" aria-label="Buscador de código">
        <div className="code-search-bar">
          <svg className="code-search-icon" viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="11" cy="11" r="6.5" />
            <path d="m20 20-4.2-4.2" />
          </svg>
          <input ref={inputRef} value={query} placeholder={effectiveScope === "github" ? "Buscar en GitHub público…" : "Buscar en tus repos…"} spellCheck={false} onChange={(event) => setQuery(event.target.value)} />
          {effectiveScope === "local" ? (
            <button type="button" className="code-search-toggle" aria-pressed={isRegex} data-tip="Expresión regular" onClick={() => setIsRegex(!isRegex)}>
              .*
            </button>
          ) : null}
          <span className="code-search-seg" role="group" aria-label="Dónde buscar">
            <button type="button" aria-pressed={effectiveScope === "local"} onClick={() => pickScope("local")}>
              Mis repos
            </button>
            {isGithubOn ? (
              <button type="button" aria-pressed={effectiveScope === "github"} onClick={() => pickScope("github")}>
                GitHub
              </button>
            ) : null}
          </span>
          <select value={lang} aria-label="Lenguaje" onChange={(event) => setLang(event.target.value)}>
            {LANGUAGES.map((language) => (
              <option key={language.id} value={language.id}>
                {language.label}
              </option>
            ))}
          </select>
          <button type="button" className="code-search-close" aria-label="Cerrar (Esc)" onClick={() => useCodeSearchStore.getState().close()}>
            ×
          </button>
        </div>
        <div className="code-search-body">
          <aside className="code-search-aside">
            <FacetList title="Repositorio" facets={result?.repos ?? []} selected={repo} onPick={setRepo} />
            <FacetList title="Ruta" facets={result?.paths ?? []} selected={path} onPick={(name) => setPath(name === "(raíz)" ? "" : name)} />
          </aside>
          <div className="code-search-results">
            <div className="code-search-total">
              {search.isError ? (
                <span className="code-search-error">{search.error.message}</span>
              ) : typed.trim().length < 2 ? (
                "Escribe al menos 2 caracteres."
              ) : result ? (
                `${numberFormat.format(result.total)}${result.isCapped ? "+" : ""} resultados${result.files.length < result.total ? ` · mostrando ${result.files.length} archivos` : ""}`
              ) : (
                "Buscando…"
              )}
              {search.isFetching ? <span className="code-search-spin" aria-hidden="true" /> : null}
            </div>
            {(result?.files ?? []).map((file) => (
              <FileCard key={`${file.repo}/${file.path}`} file={file} />
            ))}
          </div>
        </div>
      </section>
    </div>,
    document.body,
  );
};
