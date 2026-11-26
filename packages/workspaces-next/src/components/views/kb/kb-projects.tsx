import { useMutation, useQuery } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { apiRequest } from "@/api/client";
import type { Workspace } from "@/api/types";
import { notify } from "@/components/notify/notify";
import { useFavicon } from "@/hooks/use-favicon";
import { relativeTime } from "@/utils/relative-time";
import { KB_TYPES, type KbSummary } from "./kb-queries";

// Conocimiento's first level (mockup manual-20261126-kb-indice, Variante 3): one shelf per sidebar category. A project
// with knowledge is a big card (its article types, the latest ones, its map); the ones without are the gaps to fill,
// with «Mandar» each and «Mandar los que faltan» per shelf. Bots stay out: their knowledge is their memory.

export const GENERAL = "";
const GHOSTS_SHOWN = 6;
const PREVIEW_MARKS = 5;
const PREVIEW_NAMES = 4;
const CONFIRM_MS = 3000;
const BOTS = "Bots";

export interface KbProject {
  key: string;
  name: string;
  workspace: Workspace | null;
  articles: KbSummary[];
  updated: number;
}

export type KbOpenMode = "articulos" | "mapa";

/** The projects with articles, newest first, and «General» last. */
export const projectsOf = (articles: KbSummary[], workspaces: Workspace[]): KbProject[] => {
  const byName = new Map<string, KbSummary[]>();
  for (const article of articles) byName.set(article.workspace || GENERAL, [...(byName.get(article.workspace || GENERAL) ?? []), article]);
  return [...byName.entries()]
    .map(([key, list]) => ({ key, name: key || "General", workspace: workspaces.find((workspace) => workspace.name === key) ?? null, articles: list, updated: Math.max(...list.map((article) => Date.parse(article.updated) || 0)) }))
    .sort((first, second) => Number(first.key === GENERAL) - Number(second.key === GENERAL) || second.updated - first.updated);
};

export const ProjectMark = ({ project, size }: { project: Pick<KbProject, "name" | "workspace">; size?: "sm" | "lg" }) => {
  const favicon = useFavicon(project.workspace?.id ?? "");
  const color = project.workspace?.color ?? "#8a8a8a";
  return (
    <span className={size ? `kb-mark is-${size}` : "kb-mark"} style={{ background: `color-mix(in srgb, ${color} 22%, #222)`, color }}>
      {favicon ? <img src={favicon} alt="" /> : project.name.slice(0, 1).toUpperCase()}
    </span>
  );
};

const BookIcon = () => (
  <svg viewBox="0 0 24 24" className="kb-ico" aria-hidden="true">
    <path d="M12 22.08c-.3 0-.6-.07-.85-.21-1.87-1.02-5.16-2.1-7.22-2.37l-.29-.04C2.33 19.3 1.25 18.07 1.25 16.74V4.66c0-.79.31-1.51.88-2.03.57-.52 1.31-.77 2.09-.7 2.2.17 5.52 1.27 7.4 2.45l.24.14c.07.04.22.04.28.01l.16-.1c1.88-1.18 5.2-2.3 7.41-2.49h.12c.73-.07 1.48.19 2.04.71.57.52.88 1.24.88 2.03v12.07c0 1.34-1.08 2.56-2.4 2.72l-.33.04c-2.06.27-5.36 1.36-7.19 2.37-.24.14-.53.2-.83.2ZM3.98 3.42c-.32 0-.61.11-.84.32-.25.23-.39.56-.39.92v12.08c0 .59.51 1.16 1.08 1.24l.3.04c2.25.3 5.7 1.43 7.7 2.52.09.04.22.05.27.03 2-1.11 5.47-2.25 7.73-2.55l.34-.04c.57-.07 1.08-.65 1.08-1.24V4.67c0-.37-.14-.69-.39-.93-.26-.23-.59-.34-.96-.32h-.12c-1.91.17-4.99 1.2-6.67 2.25l-.16.11c-.55.34-1.33.34-1.86.01l-.24-.14C9.14 4.6 6.06 3.58 4.1 3.42h-.12Z" />
    <path d="M12 21.24c-.41 0-.75-.34-.75-.75v-15c0-.41.34-.75.75-.75s.75.34.75.75v15c0 .42-.34.75-.75.75Z" />
  </svg>
);

const MapIcon = () => (
  <svg viewBox="0 0 24 24" className="kb-ico" aria-hidden="true">
    <path d="M15.65 21.41c-.43 0-.86-.09-1.21-.26l-5.25-2.63c-.3-.15-.89-.14-1.18.03l-2.36 1.35c-1.02.58-2.07.66-2.86.19-.8-.46-1.25-1.4-1.25-2.58V7.79c0-.91.6-1.94 1.39-2.39l4.33-2.48c.73-.42 1.84-.45 2.59-.07l5.25 2.63c.3.15.88.13 1.18-.03l2.35-1.34c1.02-.58 2.07-.66 2.86-.19.8.46 1.25 1.4 1.25 2.58v9.73c0 .91-.6 1.94-1.39 2.39l-4.33 2.48c-.38.2-.88.31-1.37.31Zm-7.01-4.49c.43 0 .86.09 1.21.26l5.25 2.63c.3.15.88.13 1.18-.03l4.33-2.48c.32-.18.63-.72.63-1.08V6.49c0-.63-.18-1.1-.51-1.28-.32-.18-.82-.11-1.36.2l-2.35 1.34c-.73.42-1.84.45-2.59.07L9.18 4.19c-.3-.15-.88-.13-1.18.03L3.67 6.7c-.32.18-.63.72-.63 1.09v9.73c0 .63.18 1.1.5 1.28.32.19.82.11 1.37-.2l2.35-1.34c.39-.23.89-.34 1.38-.34Z" />
    <path d="M8.56 17.75c-.41 0-.75-.34-.75-.75V4c0-.41.34-.75.75-.75s.75.34.75.75v13c0 .41-.34.75-.75.75ZM15.73 20.75c-.41 0-.75-.34-.75-.75V6.62c0-.41.34-.75.75-.75s.75.34.75.75V20c0 .41-.34.75-.75.75Z" />
  </svg>
);

const SendIcon = () => (
  <svg viewBox="0 0 24 24" className="kb-ico" aria-hidden="true">
    <path d="M5.41 21.75c-1.12 0-1.83-.38-2.28-.83-.88-.88-1.5-2.75.48-6.72l.87-1.73c.11-.23.11-.71 0-.94L3.61 9.8C1.62 5.83 2.25 3.95 3.13 3.08c.87-.88 2.75-1.51 6.71.48l8.56 4.28c2.13 1.06 3.3 2.54 3.3 4.16s-1.17 3.1-3.29 4.16l-8.56 4.28c-1.94.97-3.38 1.31-4.44 1.31Zm0-18c-.54 0-.96.13-1.22.39-.73.72-.44 2.59.76 4.98l.87 1.74c.32.65.32 1.63 0 2.28l-.87 1.73c-1.2 2.4-1.49 4.26-.76 4.98.72.73 2.59.44 4.99-.76l8.56-4.28c1.57-.78 2.46-1.81 2.46-2.82s-.9-2.04-2.47-2.82L9.17 4.9c-1.52-.76-2.83-1.15-3.76-1.15Z" />
    <path d="M10.84 12.75h-5.4c-.41 0-.75-.34-.75-.75s.34-.75.75-.75h5.4c.41 0 .75.34.75.75s-.34.75-.75.75Z" />
  </svg>
);

const TYPE_COLOR: Record<string, string> = { guia: "var(--kb-t-guia)", problema: "var(--kb-t-problema)", pregunta: "var(--kb-t-pregunta)", migracion: "var(--kb-t-migracion)" };
const SHORT: Record<string, string> = { guia: "Guías", problema: "Problemas", pregunta: "Preguntas", migracion: "Migraciones" };

const sendWorkspace = (workspace: Workspace) => apiRequest(`/kb/workspace/${encodeURIComponent(workspace.id)}`, { method: "POST" });

const BigCard = ({ project, onOpen }: { project: KbProject; onOpen: (mode: KbOpenMode) => void }) => {
  const map = useQuery({
    queryKey: ["kb", "mapa", project.workspace?.id ?? ""],
    queryFn: ({ signal }) => apiRequest<{ exists: boolean; layers?: number }>(`/kb/mapa/${encodeURIComponent(project.workspace?.id ?? "")}`, { signal }),
    enabled: Boolean(project.workspace),
    staleTime: 60_000,
  }).data;
  const recent = project.articles.toSorted((first, second) => Date.parse(second.updated) - Date.parse(first.updated)).slice(0, 2);
  return (
    <article className="kb-book is-big">
      <button type="button" className="kb-book-top" onClick={() => onOpen("articulos")}>
        <ProjectMark project={project} size="lg" />
        <span>
          <h3>{project.name}</h3>
          <small>
            {project.articles.length} {project.articles.length === 1 ? "artículo" : "artículos"} · {relativeTime(project.updated)}
          </small>
        </span>
      </button>
      <div className="kb-stats">
        {KB_TYPES.map((type) => (
          <div key={type.id} className="kb-stat">
            <b>{project.articles.filter((article) => article.type === type.id).length}</b>
            <span>{SHORT[type.id]}</span>
          </div>
        ))}
      </div>
      <div className="kb-recent">
        {recent.map((article) => (
          <button key={article.slug} type="button" onClick={() => onOpen("articulos")}>
            <i style={{ background: TYPE_COLOR[article.type] }} />
            {article.title}
          </button>
        ))}
      </div>
      <div className="kb-book-actions">
        <button type="button" className="kb-btn is-primary is-sm" onClick={() => onOpen("articulos")}>
          <BookIcon />
          Artículos
        </button>
        {project.workspace ? (
          <button type="button" className="kb-btn is-sm" onClick={() => onOpen("mapa")}>
            <MapIcon />
            {map?.exists ? `Mapa · ${map.layers ?? 0} capas` : "Mapa"}
          </button>
        ) : null}
      </div>
    </article>
  );
};

const GhostCard = ({ workspace, isSent, onSent }: { workspace: Workspace; isSent: boolean; onSent: () => void }) => {
  const send = useMutation({ mutationFn: () => sendWorkspace(workspace), onSuccess: onSent, onError: (failure: Error) => notify({ kind: "error", title: "No pude mandarlo", body: failure.message }) });
  return (
    <article className="kb-book is-ghost">
      <div className="kb-book-name">
        <ProjectMark project={{ name: workspace.name, workspace }} size="sm" />
        <b>{workspace.name}</b>
      </div>
      {isSent ? <span className="kb-pill is-info">Armando…</span> : <span className="kb-ghost-note">Sin mapa ni artículos</span>}
      <button type="button" className="kb-ghost-act" disabled={isSent || send.isPending} onClick={() => send.mutate()} title="Una sesión repasa su código y arma su mapa y sus artículos">
        {isSent ? (
          "En eso"
        ) : (
          <>
            <SendIcon />
            Mandar
          </>
        )}
      </button>
    </article>
  );
};

interface Shelf {
  name: string;
  documented: KbProject[];
  pending: Workspace[];
}

const ShelfView = ({ shelf, sent, onSent, onOpen }: { shelf: Shelf; sent: Set<string>; onSent: (ids: string[]) => void; onOpen: (key: string, mode: KbOpenMode) => void }) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const [isConfirming, setIsConfirming] = useState(false);
  const confirmTimer = useRef(0);
  const missing = shelf.pending.filter((workspace) => !sent.has(workspace.id));
  const total = shelf.documented.length + shelf.pending.length;
  const sendAll = useMutation({
    mutationFn: async () => {
      for (const workspace of missing) await sendWorkspace(workspace);
      return missing.map((workspace) => workspace.id);
    },
    onSuccess: (ids) => {
      onSent(ids);
      notify({ kind: "info", title: `Mandados ${ids.length} a Conocimiento`, body: "Cada uno tiene su sesión armando el mapa y los artículos." });
    },
    onError: (failure: Error) => notify({ kind: "error", title: "No pude mandarlos todos", body: failure.message }),
  });
  const askSendAll = () => {
    if (!isConfirming) {
      setIsConfirming(true);
      confirmTimer.current = window.setTimeout(() => setIsConfirming(false), CONFIRM_MS);
      return;
    }
    window.clearTimeout(confirmTimer.current);
    setIsConfirming(false);
    sendAll.mutate();
  };
  const ghosts = isExpanded ? shelf.pending : shelf.pending.slice(0, shelf.documented.length ? GHOSTS_SHOWN : 0);
  const hidden = shelf.pending.length - ghosts.length;
  return (
    <section className="kb-shelf">
      <header className="kb-shelf-head">
        <h2>{shelf.name}</h2>
        <span className="kb-shelf-meta">
          {shelf.documented.length} de {total} documentados
        </span>
        <span className="kb-meter" aria-hidden="true">
          <i style={{ width: `${total ? (shelf.documented.length / total) * 100 : 0}%` }} />
        </span>
        {missing.length ? (
          <button type="button" className={isConfirming ? "kb-btn is-ghost is-sm is-armed" : "kb-btn is-ghost is-sm"} disabled={sendAll.isPending} onClick={askSendAll} title="Abre una sesión por proyecto">
            <SendIcon />
            {sendAll.isPending ? "Mandando…" : isConfirming ? `¿Abrir ${missing.length} sesiones?` : missing.length === shelf.pending.length && !shelf.documented.length ? `Mandar los ${missing.length}` : `Mandar los ${missing.length} que faltan`}
          </button>
        ) : null}
      </header>
      {shelf.documented.length || isExpanded ? (
        <div className="kb-shelf-grid">
          {shelf.documented.map((project) => (
            <BigCard key={project.key} project={project} onOpen={(mode) => onOpen(project.key, mode)} />
          ))}
          {ghosts.map((workspace) => (
            <GhostCard key={workspace.id} workspace={workspace} isSent={sent.has(workspace.id)} onSent={() => onSent([workspace.id])} />
          ))}
          {hidden > 0 ? (
            <button type="button" className="kb-more" onClick={() => setIsExpanded(true)}>
              y {hidden} más
            </button>
          ) : null}
        </div>
      ) : (
        <div className="kb-collapsed">
          <span className="kb-stack">
            {shelf.pending.slice(0, PREVIEW_MARKS).map((workspace) => (
              <ProjectMark key={workspace.id} project={{ name: workspace.name, workspace }} size="sm" />
            ))}
          </span>
          <span>
            {shelf.pending.length === 2 ? (
              <>
                <b>{shelf.pending[0]?.name}</b> y <b>{shelf.pending[1]?.name}</b>
              </>
            ) : shelf.pending.length > PREVIEW_NAMES ? (
              <>
                <b>{shelf.pending.slice(0, PREVIEW_NAMES).map((workspace) => workspace.name).join(", ")}</b> y {shelf.pending.length - PREVIEW_NAMES} más
              </>
            ) : (
              <b>{shelf.pending.map((workspace) => workspace.name).join(", ")}</b>
            )}{" "}
            {shelf.pending.length === 1 ? "todavía no tiene conocimiento" : "todavía no tienen conocimiento"}
          </span>
          <button type="button" className="kb-btn is-sm" onClick={() => setIsExpanded(true)}>
            {shelf.pending.length > 2 ? `Ver los ${shelf.pending.length}` : "Ver"}
          </button>
        </div>
      )}
    </section>
  );
};

const isBot = (workspace: Workspace) => Boolean(workspace.bot) || workspace.group === BOTS;

/** Shelves in the sidebar's category order; projects whose workspace is gone and «General» go to «Otros». */
const shelvesOf = (projects: KbProject[], workspaces: Workspace[], withBots: boolean): Shelf[] => {
  const shelves = new Map<string, Shelf>();
  const shelfFor = (name: string) => {
    const existing = shelves.get(name);
    if (existing) return existing;
    const created: Shelf = { name, documented: [], pending: [] };
    shelves.set(name, created);
    return created;
  };
  for (const workspace of workspaces) {
    if (workspace.archived || workspace.temporal || (!withBots && isBot(workspace))) continue;
    const project = projects.find((candidate) => candidate.workspace?.id === workspace.id);
    const shelf = shelfFor(workspace.group || "Sin categoría");
    if (project) shelf.documented.push(project);
    else shelf.pending.push(workspace);
  }
  for (const project of projects) if (!project.workspace) shelfFor("Otros").documented.push(project);
  return [...shelves.values()].filter((shelf) => shelf.documented.length || shelf.pending.length).sort((first, second) => Number(second.documented.length > 0) - Number(first.documented.length > 0));
};

export const KbProjects = ({ projects, workspaces, onOpen }: { projects: KbProject[]; workspaces: Workspace[]; onOpen: (key: string, mode: KbOpenMode) => void }) => {
  const [withBots, setWithBots] = useState(false);
  const [sent, setSent] = useState(() => new Set<string>());
  const shelves = shelvesOf(projects, workspaces, withBots);
  const bots = workspaces.filter((workspace) => isBot(workspace) && !workspace.archived).length;
  const onSent = (ids: string[]) => setSent((current) => new Set([...current, ...ids]));
  return (
    <div className="kb-shelves">
      {shelves.map((shelf) => (
        <ShelfView key={shelf.name} shelf={shelf} sent={sent} onSent={onSent} onOpen={onOpen} />
      ))}
      {bots ? (
        <p className="kb-bots-note">
          {withBots ? "Los bots están a la vista." : `Los ${bots} bots no aparecen aquí: su conocimiento es su memoria.`}{" "}
          <button type="button" onClick={() => setWithBots(!withBots)}>
            {withBots ? "Ocultarlos" : "Mostrarlos"}
          </button>
        </p>
      ) : null}
    </div>
  );
};
