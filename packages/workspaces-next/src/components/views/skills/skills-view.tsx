import { queryOptions, useQuery } from "@tanstack/react-query";
import { useDeferredValue, useMemo, useState } from "react";
import { apiRequest } from "@/api/client";
import { foldText } from "@/components/composer/utils/fold-text";
import { notify } from "@/components/notify/notify";
import { renderMarkdown } from "@/components/thread/markdown/render-markdown";
import "@/styles/skills-view.css";

// Biblioteca de skills: todas las que Claude Code puede cargar en esta PC, las tuyas (~/.claude/skills) y las de cada
// plugin instalado (skills-library.mjs en el servidor). Se buscan, se filtran por origen y se abre su SKILL.md al lado.

interface SkillEntry {
  id: string;
  name: string;
  description: string;
  argumentHint: string | null;
  command: string;
  source: "tuya" | "plugin";
  plugin: string | null;
  version: string | null;
  enabled: boolean;
  path: string;
  updatedAt: number;
}

interface SkillDetail extends SkillEntry {
  body: string;
  files: string[];
}

interface PluginEntry {
  id: string;
  plugin: string;
  enabled: boolean;
  version: string;
}

const ALL = "todas";
const OWN = "tuyas";

const libraryQuery = queryOptions({
  queryKey: ["skills-library"],
  queryFn: ({ signal }) => apiRequest<{ skills: SkillEntry[]; plugins: PluginEntry[] }>("/skills-library", { signal }),
  staleTime: 60_000,
});

const skillQuery = (id: string) =>
  queryOptions({
    queryKey: ["skills-library", id],
    queryFn: ({ signal }) => apiRequest<SkillDetail>(`/skills-library/${encodeURIComponent(id)}`, { signal }),
    staleTime: 60_000,
  });

const copy = (text: string) =>
  navigator.clipboard.writeText(text).then(
    () => notify({ kind: "info", title: `${text} copiado` }),
    () => notify({ kind: "error", title: "No pude copiarlo" }),
  );

const SearchIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <circle cx="11" cy="11" r="6.5" />
    <path d="m16 16 4 4" />
  </svg>
);

const SkillDoc = ({ id, onClose }: { id: string; onClose: () => void }) => {
  const doc = useQuery(skillQuery(id));
  const html = useMemo(() => (doc.data ? renderMarkdown(doc.data.body) : ""), [doc.data]);
  const skill = doc.data;
  return (
    <aside className="skills-doc" aria-label="Detalle de la skill">
      <header className="skills-doc-head">
        <div>
          <h2>{skill?.name ?? id}</h2>
          {skill ? (
            <p>
              {skill.plugin ? `Plugin ${skill.plugin} ${skill.version ?? ""}` : "Tuya · ~/.claude/skills"}
              {skill.enabled ? null : <i className="skills-off">Plugin desactivado</i>}
            </p>
          ) : null}
        </div>
        <button type="button" className="skills-x" aria-label="Cerrar" onClick={onClose}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M6 6l12 12M18 6 6 18" />
          </svg>
        </button>
      </header>
      {skill ? (
        <div className="skills-doc-use">
          <button type="button" className="skills-cmd" title="Copiar para escribirlo en el chat" onClick={() => void copy(skill.command)}>
            <code>
              {skill.command}
              {skill.argumentHint ? <span> {skill.argumentHint}</span> : null}
            </code>
            <span>Copiar</span>
          </button>
          <button type="button" className="skills-path" title="Copiar la carpeta" onClick={() => void copy(skill.path)}>
            {skill.path.replace(/^\/home\/[^/]+/, "~")}
          </button>
        </div>
      ) : null}
      {doc.isLoading ? <p className="skills-state">Cargando…</p> : null}
      {doc.isError ? <p className="skills-state">No pude abrir esta skill.</p> : null}
      {skill && skill.files.length > 1 ? (
        <details className="skills-files">
          <summary>{skill.files.length} archivos</summary>
          <ul>
            {skill.files.map((file) => (
              <li key={file}>{file}</li>
            ))}
          </ul>
        </details>
      ) : null}
      {html ? <div className="skills-doc-body" dangerouslySetInnerHTML={{ __html: html }} /> : null}
    </aside>
  );
};

export const SkillsView = () => {
  const library = useQuery(libraryQuery);
  const [query, setQuery] = useState("");
  const [origin, setOrigin] = useState(ALL);
  const [showOff, setShowOff] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const deferred = useDeferredValue(query);
  const skills = library.data?.skills ?? [];
  const offCount = skills.filter((skill) => !skill.enabled).length;
  const usable = showOff ? skills : skills.filter((skill) => skill.enabled);
  const origins = useMemo(() => {
    const tally = new Map<string, number>();
    for (const skill of usable) tally.set(skill.plugin ?? OWN, (tally.get(skill.plugin ?? OWN) ?? 0) + 1);
    return [...tally.entries()].sort((first, second) => Number(second[0] === OWN) - Number(first[0] === OWN) || second[1] - first[1]);
  }, [usable]);
  const shown = useMemo(() => {
    const words = foldText(deferred).split(/\s+/).filter(Boolean);
    return usable.filter((skill) => (origin === ALL || (skill.plugin ?? OWN) === origin) && words.every((word) => foldText(`${skill.name} ${skill.description} ${skill.plugin ?? ""}`).includes(word)));
  }, [usable, origin, deferred]);

  return (
    <div className="skills-view" data-open={openId ? "true" : undefined}>
      <section className="skills-main">
        <header className="skills-head">
          <div className="skills-title">
            <h1>Skills</h1>
            <span>
              {usable.length} {usable.length === 1 ? "skill" : "skills"}
            </span>
          </div>
          <label className="skills-search">
            <SearchIcon />
            <input type="search" value={query} placeholder="Busca por nombre o para qué sirve" aria-label="Buscar skills" onChange={(event) => setQuery(event.target.value)} />
          </label>
        </header>
        <div className="skills-origins" role="tablist" aria-label="Origen">
          <button type="button" role="tab" aria-selected={origin === ALL} onClick={() => setOrigin(ALL)}>
            Todas <em>{usable.length}</em>
          </button>
          {origins.map(([id, count]) => (
            <button key={id} type="button" role="tab" aria-selected={origin === id} onClick={() => setOrigin(id)}>
              {id === OWN ? "Tuyas" : id} <em>{count}</em>
            </button>
          ))}
          {offCount ? (
            <label className="skills-off-toggle">
              <input
                type="checkbox"
                checked={showOff}
                onChange={(event) => {
                  setShowOff(event.target.checked);
                  setOrigin(ALL);
                }}
              />
              Ver las de plugins desactivados ({offCount})
            </label>
          ) : null}
        </div>
        {library.isPending ? (
          <p className="skills-state">Cargando la biblioteca…</p>
        ) : library.isError ? (
          <p className="skills-state">No pude leer las skills: {library.error.message}</p>
        ) : shown.length ? (
          <ul className="skills-grid">
            {shown.map((skill) => (
              <li key={skill.id}>
                <button type="button" className="skills-card" aria-current={skill.id === openId || undefined} data-off={skill.enabled ? undefined : "true"} onClick={() => setOpenId(skill.id)}>
                  <span className="skills-card-top">
                    <b>{skill.name}</b>
                    <i>{skill.plugin ?? "Tuya"}</i>
                  </span>
                  <span className="skills-card-desc">{skill.description || "Sin descripción."}</span>
                  <code>{skill.command}</code>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <div className="skills-state">
            <p>Nada con «{deferred.trim()}».</p>
            <button type="button" className="skills-clear" onClick={() => { setQuery(""); setOrigin(ALL); }}>
              Ver todas
            </button>
          </div>
        )}
      </section>
      {openId ? <SkillDoc key={openId} id={openId} onClose={() => setOpenId(null)} /> : null}
    </div>
  );
};
