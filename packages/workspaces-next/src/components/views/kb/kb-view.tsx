import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";
import { apiRequest } from "@/api/client";
import { workspacesQuery } from "@/api/queries";
import { foldText } from "@/components/composer/utils/fold-text";
import { relativeTime } from "@/utils/relative-time";
import { KbEditor, type KbDraft } from "./kb-editor";
import { KbMap } from "./kb-map";
import { GENERAL, type KbOpenMode, KbProjects, ProjectMark, projectsOf } from "./kb-projects";
import { KB_TYPES, type KbArticle, type KbSummary, type KbType, areaLabel, kbArticleQuery, kbListQuery, useKbStore } from "./kb-queries";
import "@/styles/kb-view.css";

// Base de conocimiento (como supabase.com/kb): guías, problemas resueltos, preguntas y migraciones de estos proyectos,
// en ~/.local/share/lens-workspaces/kb. Los agentes la leen por su llms.txt y escriben ahí lo que resuelven.

type Draft = KbDraft;

const TEMPLATES: Record<KbType, string> = {
  guia: "## Para qué sirve\n\n\n\n## Pasos\n\n1. \n",
  problema: "## Síntoma\n\n\n\n## Causa\n\n\n\n## Arreglo\n\n",
  pregunta: "## Respuesta\n\n",
  migracion: "## Desde\n\n\n\n## Pasos\n\n1. \n\n## Qué revisar después\n\n",
};

const NEW_DRAFT: Draft = { slug: null, title: "", type: "guia", area: "", tags: "", workspace: "", body: TEMPLATES.guia };

const typeLabel = (type: KbType) => KB_TYPES.find((candidate) => candidate.id === type)?.singular ?? type;
const draftOf = (article: KbArticle): Draft => ({ slug: article.slug, title: article.title, type: article.type, area: article.area ?? "", tags: article.tags.join(", "), workspace: article.workspace, body: article.body });
const updatedAt = (iso: string) => relativeTime(Date.parse(iso));

const sameDraft = (left: Draft, right: Draft) => (Object.keys(left) as (keyof Draft)[]).every((key) => left[key] === right[key]);
const putArticle = (draft: Draft) =>
  apiRequest<KbArticle>(`/kb/${encodeURIComponent(draft.slug ?? "")}`, { method: "PUT", body: { title: draft.title, type: draft.type, area: draft.area, tags: draft.tags, workspace: draft.workspace, body: draft.body } });

// Un artículo abierto se edita en el sitio, como una página de Notion: cada cambio se guarda solo al rato de dejar de
// escribir (y al cambiar de artículo). Borrar pide un segundo clic en el mismo botón (sin window.confirm, que la app
// de escritorio no muestra).
const KbPage = ({ article, onDeleted }: { article: KbArticle; onDeleted: () => void }) => {
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState(() => draftOf(article));
  const [saved, setSaved] = useState(draft);
  const [confirming, setConfirming] = useState(false);
  const pending = useRef({ draft, saved });
  pending.current = { draft, saved };
  const save = useMutation({
    mutationFn: putArticle,
    onSuccess: (result, sent) => {
      setSaved(sent);
      queryClient.setQueryData(kbArticleQuery(article.slug).queryKey, result);
      void queryClient.invalidateQueries({ queryKey: kbListQuery.queryKey, exact: true });
    },
  });
  const remove = useMutation({
    mutationFn: () => apiRequest(`/kb/${encodeURIComponent(article.slug)}`, { method: "DELETE" }),
    onSuccess: () => {
      queryClient.removeQueries({ queryKey: kbArticleQuery(article.slug).queryKey });
      void queryClient.invalidateQueries({ queryKey: kbListQuery.queryKey, exact: true });
      onDeleted();
    },
  });
  const isDirty = !sameDraft(draft, saved);

  useEffect(() => {
    if (!isDirty || !draft.title.trim()) return;
    const timer = setTimeout(() => save.mutate(draft), 700);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft, saved]);
  // Lo que quedó sin guardar al irse a otro artículo, se guarda igual.
  useEffect(
    () => () => {
      const { draft: last, saved: done } = pending.current;
      if (!sameDraft(last, done) && last.title.trim()) void putArticle(last).then(() => queryClient.invalidateQueries({ queryKey: ["kb"] }));
    },
    [queryClient],
  );
  useEffect(() => {
    if (!confirming) return;
    const timer = setTimeout(() => setConfirming(false), 3000);
    return () => clearTimeout(timer);
  }, [confirming]);

  const status = save.isError ? "No se pudo guardar" : save.isPending ? "Guardando…" : isDirty ? "Sin guardar" : `Editado ${updatedAt(article.updated)}`;
  return (
    <KbEditor
      draft={draft}
      onChange={setDraft}
      onTypeChange={(next) => setDraft({ ...draft, type: next })}
      onSave={() => save.mutate(draft)}
      onCancel={() => {}}
      isSaving={save.isPending}
      error={save.isError ? save.error.message : remove.isError ? remove.error.message : null}
      autosave={{
        status,
        actions: (
          <>
            <a className="kb-btn is-ghost" href={`/api/kb/${article.slug}.md`} target="_blank" rel="noreferrer" title="La versión en Markdown, la que leen los agentes">
              .md
            </a>
            <button type="button" className={`kb-btn ${confirming ? "is-danger is-armed" : "is-ghost"}`} disabled={remove.isPending} onClick={() => (confirming ? remove.mutate() : setConfirming(true))}>
              {remove.isPending ? "Borrando…" : confirming ? "¿Borrar? Clic otra vez" : "Borrar"}
            </button>
          </>
        ),
      }}
    />
  );
};

// Mientras carga el artículo elegido: la forma de la página, sin texto.
const KbSkeleton = () => (
  <div className="kb-skeleton" aria-busy="true" aria-label="Cargando artículo">
    <span className="is-title" />
    <span className="is-prop" />
    <span className="is-prop" />
    <span className="is-prop" />
    <span />
    <span />
    <span className="is-short" />
    <span />
    <span className="is-short" />
  </div>
);

const SearchIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <circle cx="11" cy="11" r="6.5" />
    <path d="m16 16 4 4" />
  </svg>
);

const BackIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="m15 6-6 6 6 6" />
  </svg>
);

const matchesQuery = (article: KbSummary, words: string[]) => words.every((word) => foldText(`${article.title} ${article.summary} ${article.tags.join(" ")} ${article.area}`).includes(word));

// Conocimiento, encapsulated by project: the first level lists the projects (kb-projects.tsx); inside one, only its
// articles, grouped by type, and its code map. A search on the first level looks in every project, grouped by project.
export const KbView = () => {
  const queryClient = useQueryClient();
  const list = useQuery(kbListQuery);
  const workspaces = useQuery(workspacesQuery).data ?? [];
  const openSlug = useKbStore((state) => state.openSlug);
  const setOpenSlug = useKbStore((state) => state.setOpenSlug);
  const [projectKey, setProjectKey] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [draft, setDraft] = useState<Draft | null>(null);
  const [mode, setMode] = useState<"articulos" | "mapa">("articulos");
  const articles = list.data ?? [];
  const projects = useMemo(() => projectsOf(articles, workspaces), [articles, workspaces]);
  const words = foldText(query).split(/\s+/).filter(Boolean);

  // an article opened from elsewhere (the palette, a link) opens its project
  const opened = openSlug ? articles.find((article) => article.slug === openSlug) : undefined;
  const activeKey = projectKey ?? (opened ? opened.workspace || GENERAL : null);
  const project = activeKey === null ? null : (projects.find((candidate) => candidate.key === activeKey) ?? { key: activeKey, name: activeKey || "General", workspace: workspaces.find((workspace) => workspace.name === activeKey) ?? null, articles: [], updated: 0 });
  const own = project?.articles ?? [];
  const shown = own.filter((article) => matchesQuery(article, words));
  const groups = KB_TYPES.map((type) => ({ ...type, items: shown.filter((article) => article.type === type.id).toSorted((first, second) => first.title.localeCompare(second.title, "es")) })).filter((group) => group.items.length);
  const selected = openSlug && own.some((article) => article.slug === openSlug) ? openSlug : (groups[0]?.items[0]?.slug ?? null);
  const article = useQuery({ ...kbArticleQuery(selected ?? ""), enabled: Boolean(project) && Boolean(selected) && !draft && mode === "articulos", staleTime: 30_000 });

  useEffect(() => {
    if (openSlug && list.data && !list.data.some((candidate) => candidate.slug === openSlug)) setOpenSlug(null);
  }, [list.data, openSlug, setOpenSlug]);

  const refresh = () => void queryClient.invalidateQueries({ queryKey: ["kb"] });
  const save = useMutation({
    mutationFn: (next: Draft) => {
      const body = { title: next.title, type: next.type, area: next.area, tags: next.tags, workspace: next.workspace, body: next.body };
      return next.slug ? apiRequest<KbArticle>(`/kb/${encodeURIComponent(next.slug)}`, { method: "PUT", body }) : apiRequest<KbArticle>("/kb", { method: "POST", body });
    },
    onSuccess: (saved) => {
      setDraft(null);
      setOpenSlug(saved.slug);
      refresh();
    },
  });
  const openProject = (key: string | null, nextMode: KbOpenMode = "articulos") => {
    setProjectKey(key);
    setOpenSlug(null);
    setDraft(null);
    setMode(nextMode);
    setQuery("");
  };

  if (!project) {
    const found = words.length ? projects.map((candidate) => ({ ...candidate, articles: candidate.articles.filter((entry) => matchesQuery(entry, words)) })).filter((candidate) => candidate.articles.length) : [];
    return (
      <div className="kb-view is-index">
        <header className="kb-index-head">
          <h1>Conocimiento</h1>
          <span className="kb-index-sub">
            {projects.filter((candidate) => candidate.workspace).length} de {workspaces.filter((workspace) => !workspace.archived && !workspace.temporal && !workspace.bot && workspace.group !== "Bots").length} proyectos documentados
          </span>
          <label className="kb-search">
            <SearchIcon />
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Busca en todos los proyectos…" aria-label="Buscar en la base de conocimiento" />
          </label>
          <a className="kb-link" href="/api/kb/llms.txt" target="_blank" rel="noreferrer" title="El índice que leen los agentes">
            llms.txt
          </a>
        </header>
        {list.isLoading ? (
          <p className="kb-none">Cargando…</p>
        ) : words.length ? (
          <div className="kb-found">
            {found.length ? (
              found.map((candidate) => (
                <section key={candidate.key} className="kb-found-group">
                  <button type="button" className="kb-found-head" onClick={() => openProject(candidate.key)}>
                    <ProjectMark project={candidate} />
                    <b>{candidate.name}</b>
                    <em>{candidate.articles.length}</em>
                  </button>
                  <ul>
                    {candidate.articles.map((entry) => (
                      <li key={entry.slug}>
                        <button
                          type="button"
                          onClick={() => {
                            setProjectKey(candidate.key);
                            setOpenSlug(entry.slug);
                            setQuery("");
                          }}
                        >
                          <strong>{entry.title}</strong>
                          <small>{typeLabel(entry.type)}</small>
                        </button>
                      </li>
                    ))}
                  </ul>
                </section>
              ))
            ) : (
              <p className="kb-none">Nada con «{query.trim()}» en ningún proyecto.</p>
            )}
          </div>
        ) : (
          <KbProjects projects={projects} workspaces={workspaces} onOpen={openProject} />
        )}
      </div>
    );
  }

  const current = article.data;
  return (
    <div className="kb-view">
      <aside className="kb-side">
        <header className="kb-proj-head">
          <button type="button" className="kb-back" onClick={() => openProject(null)}>
            <BackIcon />
            Proyectos
          </button>
          <div className="kb-proj-title">
            <ProjectMark project={project} />
            <h1>{project.name}</h1>
          </div>
          <div className="kb-proj-tools">
            <div className="kb-mode" role="tablist" aria-label="Qué ver">
              <button type="button" role="tab" aria-selected={mode === "articulos"} onClick={() => setMode("articulos")}>
                Artículos <em>{own.length}</em>
              </button>
              {project.workspace ? (
                <button type="button" role="tab" aria-selected={mode === "mapa"} onClick={() => setMode("mapa")}>
                  Mapa
                </button>
              ) : null}
            </div>
            <button
              type="button"
              className="kb-btn is-primary"
              onClick={() => {
                setMode("articulos");
                setDraft({ ...NEW_DRAFT, workspace: project.key });
              }}
            >
              Nuevo
            </button>
          </div>
        </header>
        <label className="kb-search">
          <SearchIcon />
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={`Busca en ${project.name}…`} aria-label={`Buscar en ${project.name}`} />
        </label>
        <div className="kb-list kb-grouped">
          {groups.map((group) => (
            <section key={group.id} className="kb-group">
              <h2>
                {group.label} <em>{group.items.length}</em>
              </h2>
              <ul>
                {group.items.map((entry) => (
                  <li key={entry.slug}>
                    <button
                      type="button"
                      aria-current={mode === "articulos" && !draft && entry.slug === selected ? "true" : undefined}
                      onClick={() => {
                        setDraft(null);
                        setMode("articulos");
                        setOpenSlug(entry.slug);
                      }}
                    >
                      <strong>{entry.title}</strong>
                      <span>{entry.summary}</span>
                      <small>
                        {entry.area ? `${areaLabel(entry.area)} · ` : ""}
                        {updatedAt(entry.updated)}
                      </small>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ))}
          {own.length && !shown.length ? <p className="kb-none">Nada con «{query.trim()}» en {project.name}.</p> : null}
          {!own.length ? <p className="kb-none">{project.name} todavía no tiene artículos.</p> : null}
        </div>
      </aside>

      <section className={mode === "mapa" ? "kb-main is-map" : "kb-main"}>
        {mode === "mapa" && project.workspace ? (
          <KbMap workspaceId={project.workspace.id} name={project.name} />
        ) : draft ? (
          <KbEditor
            key={draft.slug ?? "nuevo"}
            draft={draft}
            onChange={setDraft}
            onTypeChange={(next) => setDraft({ ...draft, type: next, body: draft.body.trim() && draft.body !== TEMPLATES[draft.type] ? draft.body : TEMPLATES[next] })}
            onSave={() => save.mutate(draft)}
            onCancel={() => setDraft(null)}
            isSaving={save.isPending}
            error={save.isError ? save.error.message : null}
          />
        ) : current && current.slug === selected ? (
          <KbPage key={current.slug} article={current} onDeleted={() => setOpenSlug(null)} />
        ) : selected && article.isFetching ? (
          <KbSkeleton />
        ) : (
          <div className="kb-empty">
            <h2>{own.length ? "Elige un artículo" : `${project.name} todavía no tiene artículos`}</h2>
            <p>{project.workspace ? "Mándalo a Conocimiento desde su menú para que una sesión arme su mapa y sus artículos." : "Los artículos sin proyecto quedan aquí."}</p>
          </div>
        )}
      </section>
    </div>
  );
};
