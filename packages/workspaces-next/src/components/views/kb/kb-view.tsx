import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { apiRequest } from "@/api/client";
import { foldText } from "@/components/composer/utils/fold-text";
import { renderMarkdown } from "@/components/thread/markdown/render-markdown";
import { relativeTime } from "@/utils/relative-time";
import { KB_TYPES, type KbArticle, type KbType, kbArticleQuery, kbListQuery, useKbStore } from "./kb-queries";
import "@/styles/kb-view.css";

// Base de conocimiento (como supabase.com/kb): guías, problemas resueltos, preguntas y migraciones de estos proyectos,
// en ~/.local/share/lens-workspaces/kb. Los agentes la leen por su llms.txt y escriben ahí lo que resuelven.

type Draft = Pick<KbArticle, "title" | "type" | "body" | "workspace"> & { tags: string; slug: string | null };

const TEMPLATES: Record<KbType, string> = {
  guia: "## Para qué sirve\n\n\n\n## Pasos\n\n1. \n",
  problema: "## Síntoma\n\n\n\n## Causa\n\n\n\n## Arreglo\n\n",
  pregunta: "## Respuesta\n\n",
  migracion: "## Desde\n\n\n\n## Pasos\n\n1. \n\n## Qué revisar después\n\n",
};

const NEW_DRAFT: Draft = { slug: null, title: "", type: "guia", tags: "", workspace: "", body: TEMPLATES.guia };

const typeLabel = (type: KbType) => KB_TYPES.find((candidate) => candidate.id === type)?.singular ?? type;
const updatedAt = (iso: string) => relativeTime(Date.parse(iso));

const SearchIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <circle cx="11" cy="11" r="6.5" />
    <path d="m16 16 4 4" />
  </svg>
);

export const KbView = () => {
  const queryClient = useQueryClient();
  const list = useQuery(kbListQuery);
  const openSlug = useKbStore((state) => state.openSlug);
  const setOpenSlug = useKbStore((state) => state.setOpenSlug);
  const [query, setQuery] = useState("");
  const [type, setType] = useState<KbType | "all">("all");
  const [draft, setDraft] = useState<Draft | null>(null);
  const articles = list.data ?? [];

  const shown = useMemo(() => {
    const words = foldText(query).split(/\s+/).filter(Boolean);
    return articles.filter((article) => (type === "all" || article.type === type) && words.every((word) => foldText(`${article.title} ${article.summary} ${article.tags.join(" ")} ${article.workspace}`).includes(word)));
  }, [articles, query, type]);
  const selected = openSlug && articles.some((article) => article.slug === openSlug) ? openSlug : shown[0]?.slug ?? null;
  const article = useQuery({ ...kbArticleQuery(selected ?? ""), enabled: Boolean(selected) && !draft });

  useEffect(() => {
    if (openSlug && list.data && !list.data.some((candidate) => candidate.slug === openSlug)) setOpenSlug(null);
  }, [list.data, openSlug, setOpenSlug]);

  const refresh = () => void queryClient.invalidateQueries({ queryKey: ["kb"] });
  const importLearned = useMutation({ mutationFn: () => apiRequest<{ added: number; total: number }>("/kb/importar", { method: "POST" }), onSuccess: refresh });
  const save = useMutation({
    mutationFn: (next: Draft) => {
      const body = { title: next.title, type: next.type, tags: next.tags, workspace: next.workspace, body: next.body };
      return next.slug ? apiRequest<KbArticle>(`/kb/${encodeURIComponent(next.slug)}`, { method: "PUT", body }) : apiRequest<KbArticle>("/kb", { method: "POST", body });
    },
    onSuccess: (saved) => {
      setDraft(null);
      setOpenSlug(saved.slug);
      refresh();
    },
  });
  const remove = useMutation({
    mutationFn: (slug: string) => apiRequest(`/kb/${encodeURIComponent(slug)}`, { method: "DELETE" }),
    onSuccess: () => {
      setOpenSlug(null);
      refresh();
    },
  });

  const counts = useMemo(() => Object.fromEntries(KB_TYPES.map((candidate) => [candidate.id, articles.filter((entry) => entry.type === candidate.id).length])), [articles]);
  const current = article.data;

  return (
    <div className="kb-view">
      <aside className="kb-side">
        <header className="kb-head">
          <h1>Conocimiento</h1>
          <button type="button" className="kb-btn is-primary" onClick={() => setDraft(NEW_DRAFT)}>
            Nuevo
          </button>
        </header>
        <label className="kb-search">
          <SearchIcon />
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Busca un error, una guía…" aria-label="Buscar en la base de conocimiento" />
        </label>
        <div className="kb-types" role="tablist" aria-label="Tipo">
          <button type="button" role="tab" aria-selected={type === "all"} onClick={() => setType("all")}>
            Todo <em>{articles.length}</em>
          </button>
          {KB_TYPES.filter((candidate) => counts[candidate.id] || type === candidate.id).map((candidate) => (
            <button key={candidate.id} type="button" role="tab" aria-selected={type === candidate.id} onClick={() => setType(candidate.id)}>
              {candidate.label} <em>{counts[candidate.id] ?? 0}</em>
            </button>
          ))}
        </div>
        <ul className="kb-list">
          {shown.map((entry) => (
            <li key={entry.slug}>
              <button
                type="button"
                aria-current={!draft && entry.slug === selected ? "true" : undefined}
                onClick={() => {
                  setDraft(null);
                  setOpenSlug(entry.slug);
                }}
              >
                <strong>{entry.title}</strong>
                <span>{entry.summary}</span>
                <small>
                  {typeLabel(entry.type)}
                  {entry.workspace ? ` · ${entry.workspace}` : ""} · {updatedAt(entry.updated)}
                </small>
              </button>
            </li>
          ))}
          {list.isLoading ? <li className="kb-none">Cargando…</li> : null}
          {!list.isLoading && !articles.length ? (
            <li className="kb-none">
              Todavía no hay artículos.
              <button type="button" className="kb-btn" disabled={importLearned.isPending} onClick={() => importLearned.mutate()}>
                {importLearned.isPending ? "Trayendo…" : "Traer lo aprendido del Director"}
              </button>
            </li>
          ) : null}
          {articles.length && !shown.length ? <li className="kb-none">Nada con «{query.trim()}».</li> : null}
        </ul>
        <footer className="kb-foot">
          <button type="button" className="kb-link" disabled={importLearned.isPending} onClick={() => importLearned.mutate()} title="Convierte cada línea nueva de los APRENDIDO.md del Director en un problema resuelto">
            {importLearned.isPending ? "Trayendo…" : importLearned.data ? `${importLearned.data.added} nuevos de APRENDIDO` : "Traer de APRENDIDO"}
          </button>
          <a className="kb-link" href="/api/kb/llms.txt" target="_blank" rel="noreferrer" title="El índice que leen los agentes">
            llms.txt
          </a>
        </footer>
      </aside>

      <section className="kb-main">
        {draft ? (
          <form
            className="kb-editor"
            onSubmit={(event) => {
              event.preventDefault();
              save.mutate(draft);
            }}
          >
            <input className="kb-title-input" autoFocus value={draft.title} onChange={(event) => setDraft({ ...draft, title: event.target.value })} placeholder="Título: el síntoma, la pregunta o lo que enseña" aria-label="Título" />
            <div className="kb-editor-row">
              <select
                value={draft.type}
                aria-label="Tipo"
                onChange={(event) => {
                  const next = event.target.value as KbType;
                  setDraft({ ...draft, type: next, body: draft.body.trim() && draft.body !== TEMPLATES[draft.type] ? draft.body : TEMPLATES[next] });
                }}
              >
                {KB_TYPES.map((candidate) => (
                  <option key={candidate.id} value={candidate.id}>
                    {candidate.singular}
                  </option>
                ))}
              </select>
              <input value={draft.tags} onChange={(event) => setDraft({ ...draft, tags: event.target.value })} placeholder="Etiquetas, separadas por coma" aria-label="Etiquetas" />
              <input value={draft.workspace} onChange={(event) => setDraft({ ...draft, workspace: event.target.value })} placeholder="Workspace (opcional)" aria-label="Workspace" />
            </div>
            <textarea value={draft.body} onChange={(event) => setDraft({ ...draft, body: event.target.value })} aria-label="Contenido en Markdown" spellCheck={false} />
            {save.isError ? <p className="kb-error">{save.error.message}</p> : null}
            <div className="kb-editor-actions">
              <button type="button" className="kb-btn" onClick={() => setDraft(null)}>
                Cancelar
              </button>
              <button type="submit" className="kb-btn is-primary" disabled={save.isPending || !draft.title.trim()}>
                {save.isPending ? "Guardando…" : "Guardar"}
              </button>
            </div>
          </form>
        ) : current ? (
          <article className="kb-article" key={current.slug}>
            <header>
              <p className="kb-meta">
                <span className={`kb-type is-${current.type}`}>{typeLabel(current.type)}</span>
                {current.workspace ? <span>{current.workspace}</span> : null}
                <span>Actualizado {updatedAt(current.updated)}</span>
                {current.source ? <span>De {current.source}</span> : null}
              </p>
              <h2>{current.title}</h2>
              {current.tags.length ? (
                <p className="kb-tags">
                  {current.tags.map((tag) => (
                    <button key={tag} type="button" onClick={() => setQuery(tag)}>
                      {tag}
                    </button>
                  ))}
                </p>
              ) : null}
              <div className="kb-article-actions">
                <button type="button" className="kb-btn" onClick={() => setDraft({ slug: current.slug, title: current.title, type: current.type, tags: current.tags.join(", "), workspace: current.workspace, body: current.body })}>
                  Editar
                </button>
                <a className="kb-btn" href={`/api/kb/${current.slug}.md`} target="_blank" rel="noreferrer" title="La versión en Markdown, la que leen los agentes">
                  .md
                </a>
                <button
                  type="button"
                  className="kb-btn is-danger"
                  disabled={remove.isPending}
                  onClick={() => {
                    if (window.confirm(`¿Borrar «${current.title}»?`)) remove.mutate(current.slug);
                  }}
                >
                  Borrar
                </button>
              </div>
            </header>
            <div className="kb-doc" dangerouslySetInnerHTML={{ __html: renderMarkdown(current.body) }} />
          </article>
        ) : (
          <div className="kb-empty">
            <h2>{articles.length ? "Elige un artículo" : "Lo que ya se resolvió, en un solo lugar"}</h2>
            <p>Guías, problemas resueltos, preguntas frecuentes y migraciones. Tus agentes la consultan antes de depurar y agregan lo que resuelven.</p>
          </div>
        )}
      </section>
    </div>
  );
};
