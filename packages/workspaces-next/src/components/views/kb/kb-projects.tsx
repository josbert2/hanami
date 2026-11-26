import { useMutation } from "@tanstack/react-query";
import { useMemo } from "react";
import { apiRequest } from "@/api/client";
import type { Workspace } from "@/api/types";
import { notify } from "@/components/notify/notify";
import { useFavicon } from "@/hooks/use-favicon";
import { relativeTime } from "@/utils/relative-time";
import { KB_TYPES, type KbSummary } from "./kb-queries";

// Conocimiento's first level: one card per project. Each project's articles and map live inside it (kb-view.tsx);
// nothing from one project is mixed with another's. Articles with no project go to «General».

export const GENERAL = "";

export interface KbProject {
  key: string;
  name: string;
  workspace: Workspace | null;
  articles: KbSummary[];
  updated: number;
}

/** The projects with articles, newest first, and «General» last. */
export const projectsOf = (articles: KbSummary[], workspaces: Workspace[]): KbProject[] => {
  const byName = new Map<string, KbSummary[]>();
  for (const article of articles) byName.set(article.workspace || GENERAL, [...(byName.get(article.workspace || GENERAL) ?? []), article]);
  return [...byName.entries()]
    .map(([key, list]) => ({ key, name: key || "General", workspace: workspaces.find((workspace) => workspace.name === key) ?? null, articles: list, updated: Math.max(...list.map((article) => Date.parse(article.updated) || 0)) }))
    .sort((first, second) => Number(first.key === GENERAL) - Number(second.key === GENERAL) || second.updated - first.updated);
};

export const ProjectMark = ({ project }: { project: Pick<KbProject, "name" | "workspace"> }) => {
  const favicon = useFavicon(project.workspace?.id ?? "");
  const color = project.workspace?.color ?? "#8a8a8a";
  return (
    <span className="kb-mark" style={{ background: `color-mix(in srgb, ${color} 22%, #222)`, color }}>
      {favicon ? <img src={favicon} alt="" /> : project.name.slice(0, 1).toUpperCase()}
    </span>
  );
};

const ProjectCard = ({ project, onOpen }: { project: KbProject; onOpen: () => void }) => {
  const counts = KB_TYPES.map((type) => ({ ...type, count: project.articles.filter((article) => article.type === type.id).length })).filter((type) => type.count);
  return (
    <li>
      <button type="button" className="kb-project" onClick={onOpen}>
        <span className="kb-project-top">
          <ProjectMark project={project} />
          <span className="kb-project-name">
            <b>{project.name}</b>
            <small>
              {project.articles.length} {project.articles.length === 1 ? "artículo" : "artículos"} · {relativeTime(project.updated)}
            </small>
          </span>
        </span>
        <span className="kb-project-types">
          {counts.map((type) => (
            <i key={type.id}>
              {type.count} {type.count === 1 ? type.singular.toLowerCase() : type.label.toLowerCase()}
            </i>
          ))}
        </span>
        <span className="kb-project-recent">
          {project.articles
            .toSorted((first, second) => Date.parse(second.updated) - Date.parse(first.updated))
            .slice(0, 3)
            .map((article) => (
              <span key={article.slug}>{article.title}</span>
            ))}
        </span>
      </button>
    </li>
  );
};

const Pending = ({ workspace }: { workspace: Workspace }) => {
  const send = useMutation({
    mutationFn: () => apiRequest(`/kb/workspace/${encodeURIComponent(workspace.id)}`, { method: "POST" }),
    onSuccess: () => notify({ kind: "info", title: `Mandado ${workspace.name} a Conocimiento`, body: "Una sesión arma su mapa y sus artículos." }),
    onError: (failure: Error) => notify({ kind: "error", title: "No pude mandarlo", body: failure.message }),
  });
  return (
    <li>
      <button type="button" className="kb-pending" disabled={send.isPending || send.isSuccess} onClick={() => send.mutate()} title="Una sesión repasa su código y arma su mapa y sus artículos">
        <ProjectMark project={{ name: workspace.name, workspace }} />
        <span>{workspace.name}</span>
        <em>{send.isSuccess ? "En eso" : "Mandar"}</em>
      </button>
    </li>
  );
};

export const KbProjects = ({ projects, workspaces, onOpen }: { projects: KbProject[]; workspaces: Workspace[]; onOpen: (key: string) => void }) => {
  const without = useMemo(() => workspaces.filter((workspace) => !projects.some((project) => project.key === workspace.name)), [projects, workspaces]);
  return (
    <div className="kb-projects">
      {projects.length ? (
        <ul className="kb-project-grid">
          {projects.map((project) => (
            <ProjectCard key={project.key} project={project} onOpen={() => onOpen(project.key)} />
          ))}
        </ul>
      ) : (
        <div className="kb-empty">
          <h2>Todavía no hay conocimiento</h2>
          <p>Manda un proyecto a Conocimiento: una sesión recorre su código y arma su mapa y sus artículos, todo dentro de ese proyecto.</p>
        </div>
      )}
      {without.length ? (
        <section className="kb-pending-block">
          <h2>Sin conocimiento todavía</h2>
          <ul className="kb-pending-list">
            {without.map((workspace) => (
              <Pending key={workspace.id} workspace={workspace} />
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
};
