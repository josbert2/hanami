import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";
import { apiRequest } from "@/api/client";
import { foldText } from "@/components/composer/utils/fold-text";
import { relativeTime } from "@/utils/relative-time";
import { KbEditor, type KbDraft } from "./kb-editor";
import { KbMap } from "./kb-map";
import { KB_AREAS, KB_TYPES, type KbArticle, type KbType, areaLabel, kbArticleQuery, kbListQuery, useKbStore } from "./kb-queries";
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

// Artículos (the base) or Mapa (the interactive map of a workspace's code, kb-map.tsx).
const ModeTabs = ({ mode, onMode }: { mode: "articulos" | "mapa"; onMode: (mode: "articulos" | "mapa") => void }) => (
  <div className="kb-mode" role="tablist" aria-label="Qué ver">
    <button type="button" role="tab" aria-selected={mode === "articulos"} onClick={() => onMode("articulos")}>
      Artículos
    </button>
    <button type="button" role="tab" aria-selected={mode === "mapa"} onClick={() => onMode("mapa")}>
      Mapa
    </button>
  </div>
);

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
  const [area, setArea] = useState<string>("all");
  const [draft, setDraft] = useState<Draft | null>(null);
  const [mode, setMode] = useState<"articulos" | "mapa">("articulos");
  const articles = list.data ?? [];

  const shown = useMemo(() => {
    const words = foldText(query).split(/\s+/).filter(Boolean);
    return articles.filter((article) => (type === "all" || article.type === type) && (area === "all" || article.area === area) && words.every((word) => foldText(`${article.title} ${article.summary} ${article.tags.join(" ")} ${article.workspace} ${article.area}`).includes(word)));
  }, [articles, query, type, area]);
  const selected = openSlug && articles.some((article) => article.slug === openSlug) ? openSlug : shown[0]?.slug ?? null;
  const article = useQuery({ ...kbArticleQuery(selected ?? ""), enabled: Boolean(selected) && !draft, staleTime: 30_000 });

  useEffect(() => {
    if (openSlug && list.data && !list.data.some((candidate) => candidate.slug === openSlug)) setOpenSlug(null);
  }, [list.data, openSlug, setOpenSlug]);

  const refresh = () => void queryClient.invalidateQueries({ queryKey: ["kb"] });
  const importLearned = useMutation({ mutationFn: () => apiRequest<{ added: number; total: number }>("/kb/importar", { method: "POST" }), onSuccess: refresh });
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
  const counts = useMemo(() => Object.fromEntries(KB_TYPES.map((candidate) => [candidate.id, articles.filter((entry) => entry.type === candidate.id).length])), [articles]);
  const current = article.data;
  // Las áreas con artículos, en el orden sugerido y las demás detrás; «Sin área» al final. Solo si alguna tiene.
  const areas = useMemo(() => {
    const tally = new Map<string, number>();
    for (const entry of articles) tally.set(entry.area ?? "", (tally.get(entry.area ?? "") ?? 0) + 1);
    if (![...tally.keys()].some(Boolean)) return [];
    const order = (id: string) => (id ? KB_AREAS.findIndex((candidate) => candidate.id === id) + 1 || 99 : 100);
    return [...tally.entries()].sort((left, right) => order(left[0]) - order(right[0]));
  }, [articles]);

  if (mode === "mapa")
    return (
      <div className="kb-view is-map">
        <KbMap tabs={<ModeTabs mode={mode} onMode={setMode} />} />
      </div>
    );

  return (
    <div className="kb-view">
      <aside className="kb-side">
        <header className="kb-head">
          <h1>Conocimiento</h1>
          <ModeTabs mode={mode} onMode={setMode} />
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
        {areas.length ? (
          <div className="kb-areas" role="tablist" aria-label="Área">
            <button type="button" role="tab" aria-selected={area === "all"} onClick={() => setArea("all")}>
              Todas
            </button>
            {areas.map(([id, count]) => (
              <button key={id} type="button" role="tab" aria-selected={area === id} onClick={() => setArea(area === id ? "all" : id)}>
                {id ? areaLabel(id) : "Sin área"} <em>{count}</em>
              </button>
            ))}
          </div>
        ) : null}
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
                  {entry.area ? ` · ${areaLabel(entry.area)}` : ""}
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
            <h2>{articles.length ? "Elige un artículo" : "Lo que ya se resolvió, en un solo lugar"}</h2>
            <p>Guías, problemas resueltos, preguntas frecuentes y migraciones. Tus agentes la consultan antes de depurar y agregan lo que resuelven.</p>
          </div>
        )}
      </section>
    </div>
  );
};
