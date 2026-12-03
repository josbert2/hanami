import { queryOptions, useQuery, useQueryClient } from "@tanstack/react-query";
import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { apiRequest } from "@/api/client";
import { foldText } from "@/components/composer/utils/fold-text";
import { renderMarkdown } from "@/components/thread/markdown/render-markdown";
import { useFavicon } from "@/hooks/use-favicon";
import { log } from "@/utils/log";
import { CheckIcon, ChevronIcon } from "./composer-icons";
import "@/styles/skills-view.css";
import "@/styles/skills-picker.css";

type SkillOrigin = "proyecto" | "tuya" | "plugin" | "otro" | "mobbin";

interface WorkspaceSkill {
  id: string;
  name: string;
  description: string;
  origin: SkillOrigin;
  /** the project it comes from, for the project's own and other projects' skills */
  project: string | null;
  projectId: string | null;
  plugin: string | null;
  /** Mobbin's (mobbin.josbert.dev/skills): its category, already labeled */
  category?: string;
  categoryLabel?: string;
  collection?: string | null;
  /** loads without a choice (the project's, yours, enabled plugins') */
  isDefault: boolean;
}

interface WorkspaceSkills {
  /** false: no choice yet, every default skill runs */
  isCustom: boolean;
  active: string[];
  /** Skill tool calls in this project's sessions over the last 14 days, keyed as the tool got them */
  usage: Record<string, { count: number; lastAt: number }>;
  /** Mobbin's categories with their labels; empty without a token or offline */
  mobbinCategories?: { key: string; label: string; count: number }[];
  skills: WorkspaceSkill[];
}

interface SkillDoc extends WorkspaceSkill {
  body: string;
  files: string[];
}

// The left column: fixed groups first, then one per plugin and one per other project.
type Group = { key: string; label: string; icon?: { kind: "project"; id: string } | { kind: "letter" }; filter: (skill: WorkspaceSkill) => boolean };

const EMPTY_CATEGORIES: NonNullable<WorkspaceSkills["mobbinCategories"]> = [];

// Thousands of skills: past this many the list asks for a search instead of painting them all.
const SHOWN_MAX = 300;

const ORIGIN_LABEL: Record<SkillOrigin, string> = { proyecto: "De este proyecto", tuya: "Tuya", plugin: "Plugin", otro: "De otro proyecto", mobbin: "Mobbin" };

const workspaceSkillsQuery = (workspaceId: string) =>
  queryOptions({
    queryKey: ["workspace-skills", workspaceId],
    queryFn: ({ signal }) => apiRequest<WorkspaceSkills>(`/workspaces/${workspaceId}/skills`, { signal }),
    staleTime: 60_000,
  });

const skillDocQuery = (workspaceId: string, skillId: string) =>
  queryOptions({
    queryKey: ["workspace-skill", workspaceId, skillId],
    queryFn: ({ signal }) => apiRequest<SkillDoc>(`/workspaces/${workspaceId}/skills/${encodeURIComponent(skillId)}`, { signal }),
    staleTime: 5 * 60_000,
  });

// Iconsax outline "magicpen"-like spark, as the composer's other foot icons.
const SKILLS_ICON = (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M4 20 14 10M16 4v4M14 6h4M19 11v2M18 12h2" />
  </svg>
);

const CLOSE_ICON = (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
    <path d="m6 6 12 12M18 6 6 18" />
  </svg>
);

// How the Skill tool names each one in the transcripts: borrowed ones go through the «prestadas» bridge plugin.
const usageOf = (skill: WorkspaceSkill, usage: WorkspaceSkills["usage"]) => {
  const keys = skill.origin === "plugin" ? [`${skill.plugin}:${skill.name}`] : skill.origin === "otro" || skill.origin === "mobbin" ? [`prestadas:${skill.name}`] : [skill.name, `prestadas:${skill.name}`];
  return keys.reduce((total, key) => total + (usage[key]?.count ?? 0), 0);
};

const ProjectIcon = ({ projectId, label }: { projectId: string; label: string }) => {
  const favicon = useFavicon(projectId);
  return favicon ? <img className="skp-icon" src={favicon} alt="" /> : <span className="skp-icon is-letter">{label.slice(0, 1).toUpperCase()}</span>;
};

const SkillDetail = ({ workspaceId, skill, isOn, uses, onToggle }: { workspaceId: string; skill: WorkspaceSkill; isOn: boolean; uses: number; onToggle: () => void }) => {
  const doc = useQuery(skillDocQuery(workspaceId, skill.id));
  const html = useMemo(() => (doc.data ? renderMarkdown(doc.data.body) : ""), [doc.data]);
  const from = skill.origin === "plugin" ? `Plugin ${skill.plugin}` : skill.origin === "otro" ? `De ${skill.project}` : skill.origin === "mobbin" ? `Mobbin, ${skill.categoryLabel}` : ORIGIN_LABEL[skill.origin];
  return (
    <article className="skp-detail" aria-label={skill.name}>
      <header className="skp-detail-head">
        <h3>{skill.name}</h3>
        <button type="button" className={isOn ? "skp-switch is-on" : "skp-switch"} onClick={onToggle}>
          {isOn ? "Quitar" : "Activar"}
        </button>
      </header>
      <dl className="skp-facts">
        <div>
          <dt>Origen</dt>
          <dd>{from}</dd>
        </div>
        <div>
          <dt>Uso en 14 días</dt>
          <dd>{uses ? `${uses} ${uses === 1 ? "vez" : "veces"}` : "Sin usar"}</dd>
        </div>
        <div>
          <dt>Estado</dt>
          <dd className={isOn ? "is-on" : undefined}>{isOn ? "Activa" : "Apagada"}</dd>
        </div>
      </dl>
      {skill.description && <p className="skp-detail-desc">{skill.description}</p>}
      {doc.isPending && <p className="skp-muted">Cargando SKILL.md</p>}
      {doc.isError && <p className="skp-muted">No se pudo leer el SKILL.md.</p>}
      {html && <div className="skills-doc-body skp-doc" dangerouslySetInnerHTML={{ __html: html }} />}
    </article>
  );
};

// «Skills» in the composer's foot: which skills this workspace's runs can use. A three-pane dialog: groups (on, in use,
// the project's, yours, each plugin, each other project), the group's skills with their checkboxes, and the picked
// skill's SKILL.md. Checking one turns the choice on (only the checked ones run); «Usar las de siempre» goes back.
export const SkillsPicker = ({ workspaceId }: { workspaceId: string }) => {
  const queryClient = useQueryClient();
  const { data } = useQuery(workspaceSkillsQuery(workspaceId));
  const [isOpen, setIsOpen] = useState(false);
  const [groupKey, setGroupKey] = useState("activas");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const deferredSearch = useDeferredValue(search);
  const searchRef = useRef<HTMLInputElement>(null);
  const active = useMemo(() => new Set(data?.active ?? []), [data?.active]);
  const skills = data?.skills ?? [];
  const usage = data?.usage ?? {};
  const mobbinCategories = data?.mobbinCategories ?? EMPTY_CATEGORIES;

  useEffect(() => {
    if (!isOpen) return;
    searchRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => event.key === "Escape" && setIsOpen(false);
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [isOpen]);

  const save = (next: string[] | null) => {
    if (!data) return;
    queryClient.setQueryData(workspaceSkillsQuery(workspaceId).queryKey, {
      ...data,
      isCustom: next !== null,
      active: next ?? data.skills.filter((skill) => skill.isDefault).map((skill) => skill.id),
    });
    void apiRequest(`/workspaces/${workspaceId}`, { method: "PATCH", body: { skills: next } }).catch(() => queryClient.invalidateQueries({ queryKey: ["workspace-skills", workspaceId] }));
    log("info", "composer", "skills", { workspaceId, count: next?.length ?? "todas" });
  };
  const toggle = (id: string) => save(active.has(id) ? [...active].filter((other) => other !== id) : [...active, id]);
  const setMany = (ids: string[], isOn: boolean) => {
    const next = new Set(active);
    for (const id of ids) (isOn ? next.add(id) : next.delete(id));
    save([...next]);
  };

  const groups = useMemo<{ fixed: Group[]; plugins: Group[]; projects: Group[]; mobbin: Group[] }>(() => {
    const plugins = [...new Set(skills.filter((skill) => skill.origin === "plugin").map((skill) => skill.plugin ?? ""))].sort((a, b) => a.localeCompare(b, "es"));
    const projects = new Map(skills.filter((skill) => skill.origin === "otro" && skill.projectId).map((skill) => [skill.projectId as string, skill.project ?? ""]));
    return {
      fixed: [
        { key: "activas", label: "Activas", filter: (skill) => active.has(skill.id) },
        { key: "en-uso", label: "En uso", filter: (skill) => usageOf(skill, usage) > 0 },
        { key: "proyecto", label: "Este proyecto", filter: (skill) => skill.origin === "proyecto" },
        { key: "tuya", label: "Tuyas", filter: (skill) => skill.origin === "tuya" },
      ],
      plugins: plugins.map((plugin) => ({ key: `plugin:${plugin}`, label: plugin, icon: { kind: "letter" }, filter: (skill) => skill.origin === "plugin" && skill.plugin === plugin })),
      projects: [...projects]
        .sort(([, a], [, b]) => a.localeCompare(b, "es"))
        .map(([id, name]) => ({ key: `otro:${id}`, label: name, icon: { kind: "project", id }, filter: (skill) => skill.origin === "otro" && skill.projectId === id })),
      mobbin: [
        { key: "mobbin", label: "Todas", filter: (skill) => skill.origin === "mobbin" },
        ...mobbinCategories.map(({ key, label }): Group => ({ key: `mobbin:${key}`, label, filter: (skill) => skill.origin === "mobbin" && skill.category === key })),
      ],
    };
  }, [skills, active, usage, mobbinCategories]);
  const allGroups = [...groups.fixed, ...groups.mobbin, ...groups.plugins, ...groups.projects];
  const group = allGroups.find((candidate) => candidate.key === groupKey) ?? (groups.fixed[0] as Group);

  const needle = foldText(deferredSearch.trim());
  const listed = needle
    ? skills.filter((skill) => foldText(`${skill.name} ${skill.description} ${skill.project ?? ""} ${skill.plugin ?? ""} ${skill.categoryLabel ?? ""}`).includes(needle))
    : skills.filter(group.filter).sort((a, b) => (groupKey === "en-uso" ? usageOf(b, usage) - usageOf(a, usage) : 0));
  const shown = listed.slice(0, SHOWN_MAX);
  const selected = skills.find((skill) => skill.id === selectedId) ?? shown[0] ?? null;
  const onCount = listed.filter((skill) => active.has(skill.id)).length;
  const isAllOn = listed.length > 0 && onCount === listed.length;
  const label = data?.isCustom ? `${active.size} ${active.size === 1 ? "skill" : "skills"}` : "Skills";
  const pickGroup = (key: string) => {
    setGroupKey(key);
    setSearch("");
    setSelectedId(null);
  };

  const navItem = (item: Group) => {
    const count = skills.filter(item.filter).length;
    if (!count && item.key !== "activas") return null;
    return (
      <button key={item.key} type="button" className="skp-nav-item" aria-current={!needle && item.key === group.key ? "true" : undefined} onClick={() => pickGroup(item.key)}>
        {item.icon?.kind === "project" ? <ProjectIcon projectId={item.icon.id} label={item.label} /> : item.icon ? <span className="skp-icon is-letter">{item.label.slice(0, 1).toUpperCase()}</span> : null}
        <span className="skp-nav-label">{item.label}</span>
        <span className="skp-count">{count}</span>
      </button>
    );
  };

  return (
    <>
      <button type="button" className="picker-trigger skills-trigger" aria-haspopup="dialog" aria-expanded={isOpen} title="Skills que usa este workspace" onClick={() => setIsOpen(true)}>
        {SKILLS_ICON}
        <span className="picker-label">{label}</span>
        <ChevronIcon />
      </button>
      {isOpen &&
        createPortal(
          <div className="skp-backdrop" onPointerDown={(event) => event.target === event.currentTarget && setIsOpen(false)}>
            <div className="skp" role="dialog" aria-modal="true" aria-label="Skills de este workspace">
              <nav className="skp-nav" aria-label="Grupos de skills">
                <h2>Skills</h2>
                {groups.fixed.map(navItem)}
                {mobbinCategories.length > 0 && <h3>Mobbin</h3>}
                {mobbinCategories.length > 0 && groups.mobbin.map(navItem)}
                {groups.plugins.length > 0 && <h3>Plugins</h3>}
                {groups.plugins.map(navItem)}
                {groups.projects.length > 0 && <h3>Otros proyectos</h3>}
                {groups.projects.map(navItem)}
              </nav>

              <section className="skp-main">
                <header className="skp-main-head">
                  <input ref={searchRef} className="skp-find" type="search" placeholder={`Buscar entre ${skills.length} skills`} value={search} onChange={(event) => setSearch(event.target.value)} />
                  {data?.isCustom && (
                    <button type="button" className="skp-text-button" onClick={() => save(null)}>
                      Usar las de siempre
                    </button>
                  )}
                  <button type="button" className="skp-close" aria-label="Cerrar" onClick={() => setIsOpen(false)}>
                    {CLOSE_ICON}
                  </button>
                </header>
                <div className="skp-group-head">
                  <h3>{needle ? "Resultados" : group.key.startsWith("mobbin") ? `Mobbin: ${group.label}` : group.label}</h3>
                  <span className="skp-count">{listed.length > 0 ? `${onCount} de ${listed.length} activas` : ""}</span>
                  {listed.length > 0 && groupKey !== "activas" && (
                    <button type="button" className="skp-text-button" onClick={() => setMany(listed.map((skill) => skill.id), !isAllOn)}>
                      {isAllOn ? "Quitar todas" : "Activar todas"}
                    </button>
                  )}
                </div>
                <div className="skp-list" role="listbox" aria-label="Skills">
                  {!data && <p className="skp-muted">Cargando skills</p>}
                  {data && !listed.length && (
                    <p className="skp-muted">
                      {needle ? "Ninguna skill coincide con la búsqueda." : groupKey === "activas" ? "No hay skills activas: esta sesión corre sin skills." : groupKey === "en-uso" ? "Este proyecto no ha usado skills en 14 días." : "No hay skills aquí."}
                    </p>
                  )}
                  {shown.map((skill) => {
                    const isOn = active.has(skill.id);
                    const uses = usageOf(skill, usage);
                    return (
                      <div key={skill.id} role="option" aria-selected={selected?.id === skill.id} className={selected?.id === skill.id ? "skp-row is-selected" : "skp-row"} onClick={() => setSelectedId(skill.id)}>
                        <button
                          type="button"
                          role="checkbox"
                          aria-checked={isOn}
                          aria-label={isOn ? `Quitar ${skill.name}` : `Activar ${skill.name}`}
                          className={isOn ? "skp-box is-on" : "skp-box"}
                          onClick={(event) => {
                            event.stopPropagation();
                            toggle(skill.id);
                          }}
                        >
                          {isOn && <CheckIcon />}
                        </button>
                        <span className="skp-row-text">
                          <span className="skp-row-name">{skill.name}</span>
                          <span className="skp-row-desc">{skill.origin === "mobbin" && !groupKey.startsWith("mobbin") && !needle ? `${skill.categoryLabel}: ` : ""}{skill.description || "Sin descripción"}</span>
                        </span>
                        {uses > 0 && <span className="skp-count">{uses} {uses === 1 ? "uso" : "usos"}</span>}
                      </div>
                    );
                  })}
                  {listed.length > SHOWN_MAX && <p className="skp-muted">Hay {listed.length - SHOWN_MAX} más: busca para encontrarlas.</p>}
                </div>
              </section>

              <aside className="skp-side">
                {selected ? (
                  <SkillDetail key={selected.id} workspaceId={workspaceId} skill={selected} isOn={active.has(selected.id)} uses={usageOf(selected, usage)} onToggle={() => toggle(selected.id)} />
                ) : (
                  <p className="skp-muted">Elige una skill para ver su SKILL.md.</p>
                )}
              </aside>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
};
