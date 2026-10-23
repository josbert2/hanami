import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { type CSSProperties, Fragment, type ReactNode, useEffect, useRef, useState } from "react";
import { workspacesQuery } from "@/api/queries";
import { composerWorkspaceQuery, patchWorkspace } from "@/components/composer/composer-queries";
import { directorQuery } from "@/components/settings/director/director-queries";
import { useOpenWorkspace } from "@/components/sidebar/use-open-workspace";
import { useCurrentWorkspaceId } from "@/hooks/use-current-workspace";
import { readStoredText } from "@/utils/read-stored-text";
import { type DirectorLesson, fileStatsOf, type HeatMetric, metricOf, parseTasks, squarify, stackOf } from "./director-model";
import "@/styles/director-view.css";
import { apiRequest } from "@/api/client";
import { DirectorGraph, DirectorNote, FOLDER_ORDER, folderLabel, type VaultNote } from "./director-graph";

const METRICS: readonly { id: HeatMetric; label: string }[] = [
  { id: "touches", label: "Toques" },
  { id: "lessons", label: "Lecciones" },
  { id: "errors", label: "Errores" },
];
const countOf = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;
const MAX_CELLS = 18;
// The treemap box: wider than tall, like the card it fills (percent units).
const MAP_WIDTH = 160;
const MAP_HEIGHT = 100;
const HOT_SHARE = 0.55;
const MIN_HEAT = 0.07;
const MAX_HEAT = 0.9;
const LABEL_MIN_AREA = 90;

const shortDate = (milliseconds: number) => new Date(milliseconds).toLocaleDateString("es", { day: "numeric", month: "short" });
const stateClass = (state: string) => (state === "finished" ? "ok" : state === "error" ? "err" : "stop");

const Icon = ({ path, size = 14 }: { path: string; size?: number }) => (
  <svg className="dv-ic" viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
    <path d={path} />
  </svg>
);

const ICONS = {
  map: "M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15M15 6v15",
  bulb: "M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.7.7 1 1.5 1 2.5h6c0-1 .3-1.8 1-2.5A6 6 0 0 0 12 3z",
  check: "M4 12l5 5L20 6",
  clock: "M12 7v5l3 2M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z",
  copy: "M9 9h11v11H9zM5 15H4V4h11v1",
  search: "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-3.5-3.5",
  retry: "M20 12a8 8 0 1 1-2.3-5.7M20 4v5h-5",
  alert: "M12 8v5M12 16.5v.5M10.3 3.9 2.6 17.5A2 2 0 0 0 4.3 20.5h15.4a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z",
};

const Lesson = ({ lesson, query }: { lesson: DirectorLesson; query: string }) => {
  const mark = (text: string): ReactNode => {
    if (/`[^`]+`/.test(text)) return text.split(/(`[^`]+`)/g).map((part, index) => (/^`[^`]+`$/.test(part) ? <code key={`${index}-${part}`}>{part.slice(1, -1)}</code> : <Fragment key={`${index}-${part}`}>{mark(part)}</Fragment>));
    if (!query) return text;
    const index = text.toLowerCase().indexOf(query.toLowerCase());
    if (index < 0) return text;
    return (
      <>
        {text.slice(0, index)}
        <span className="dv-mark">{text.slice(index, index + query.length)}</span>
        {text.slice(index + query.length)}
      </>
    );
  };
  return (
    <article className="dv-lesson">
      <div className="dv-steps">
        {lesson.symptom ? (
          <div className="dv-step">
            <i>síntoma</i>
            <span>{mark(lesson.symptom)}</span>
          </div>
        ) : null}
        {lesson.cause ? (
          <div className="dv-step">
            <i>causa</i>
            <span>{mark(lesson.cause)}</span>
          </div>
        ) : null}
        <div className="dv-step is-fix">
          <i>arreglo</i>
          <span>{mark(lesson.fix)}</span>
        </div>
      </div>
      {lesson.title || lesson.date ? (
        <div className="dv-lesson-f">
          {lesson.date ? <span className="dv-num">{lesson.date}</span> : null}
          {lesson.date && lesson.title ? <span>·</span> : null}
          {lesson.title ? <span className="dv-trunc">{lesson.title}</span> : null}
        </div>
      ) : null}
    </article>
  );
};

// Director · el mapa manda (mockup manual-20261022-2345-director-visualizer, variante 2): the files the Director has
// touched as a treemap painted by touches, lessons or errors; pick one and see what it learned there, what's pending
// there and the runs that touched it.
export const DirectorView = () => {
  const currentId = useCurrentWorkspaceId() ?? readStoredText("lens-ws-current");
  const workspaces = useQuery(workspacesQuery).data ?? [];
  const [workspaceId, setWorkspaceId] = useState<string | null>(currentId);
  const activeId = workspaceId ?? currentId ?? workspaces[0]?.id ?? null;
  const workspace = workspaces.find((candidate) => candidate.id === activeId);
  const director = useQuery({ ...directorQuery(activeId ?? ""), enabled: Boolean(activeId) });
  const [chosenMetric, setMetric] = useState<HeatMetric | null>(null);
  const [selectedPath, setSelectedPath] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  // Mapa (files painted by touches) or Grafo (the Obsidian vault: notes and their links).
  const [mode, setMode] = useState<"map" | "graph">("map");
  const [openNote, setOpenNote] = useState<string | null>(null);
  const vaultNotes = useQuery({
    queryKey: ["workspaces", activeId, "director", "vault-notes"],
    queryFn: ({ signal }) => apiRequest<VaultNote[]>(`/workspaces/${activeId}/director/vault/notes`, { signal }),
    enabled: Boolean(activeId) && mode === "graph",
  });
  const searchRef = useRef<HTMLInputElement>(null);
  const openWorkspace = useOpenWorkspace();
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target;
      if (event.key !== "/" || (target instanceof HTMLElement && target.closest("input, textarea, [contenteditable='true']"))) return;
      event.preventDefault();
      searchRef.current?.focus();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  const askDirector = async () => {
    if (!activeId) return;
    await patchWorkspace(activeId, { mode: "director" }).catch(() => null);
    void queryClient.invalidateQueries({ queryKey: composerWorkspaceQuery(activeId).queryKey });
    await openWorkspace(activeId);
  };

  const header = (
    <div className="dv-head">
      <h1>Director</h1>
      <label className="dv-select">
        <span className="dv-sw" />
        <select value={activeId ?? ""} aria-label="Proyecto" onChange={(event) => setWorkspaceId(event.target.value)}>
          {workspaces.map((candidate) => (
            <option key={candidate.id} value={candidate.id}>
              {candidate.name}
            </option>
          ))}
        </select>
      </label>
      <div className="dv-chips" role="radiogroup" aria-label="Cómo verlo">
        <button type="button" role="radio" aria-checked={mode === "map"} className="dv-chip" onClick={() => setMode("map")}>
          Mapa
        </button>
        <button type="button" role="radio" aria-checked={mode === "graph"} className="dv-chip" onClick={() => setMode("graph")}>
          Grafo
        </button>
      </div>
      <span className="dv-sp" />
      <label className="dv-search">
        <Icon path={ICONS.search} />
        <input ref={searchRef} value={query} placeholder="Busca un archivo o una lección" onChange={(event) => setQuery(event.target.value)} />
        <kbd>/</kbd>
      </label>
    </div>
  );

  if (mode === "graph") {
    const notes = vaultNotes.data ?? [];
    const note = notes.find((candidate) => candidate.name === openNote) ?? notes.find((candidate) => candidate.folder === "index") ?? null;
    const counts = FOLDER_ORDER.map((folder) => ({ folder, count: notes.filter((candidate) => candidate.folder === folder).length })).filter((entry) => entry.count);
    return (
      <div className="dv">
        {header}
        {vaultNotes.isPending ? (
          <div className="dv-card dv-map-card">
            <div className="dv-map is-loading">
              <span className="dv-sk" style={{ inset: 0 }} />
            </div>
          </div>
        ) : vaultNotes.isError ? (
          <div className="dv-err">
            <Icon path={ICONS.alert} size={18} />
            <p>
              No pude leer el vault de este proyecto.
              <small>{vaultNotes.error instanceof Error ? vaultNotes.error.message : ""}</small>
            </p>
            <button type="button" className="dv-btn is-sm" onClick={() => void vaultNotes.refetch()}>
              <Icon path={ICONS.retry} />
              Reintentar
            </button>
          </div>
        ) : !notes.length ? (
          <div className="dv-card dv-map-card">
            <svg className="dv-graph is-ghost" viewBox="0 0 1000 420" aria-hidden="true">
              {[[500, 210, 26], [300, 120, 12], [700, 110, 14], [260, 300, 10], [740, 300, 12], [500, 360, 9], [420, 80, 8]].map(([x, y, r]) => (
                <circle key={`${x}:${y}`} cx={x} cy={y} r={r} />
              ))}
            </svg>
            <p className="dv-empty-text">El vault de {workspace?.name ?? "este proyecto"} todavía no tiene notas. Se llenan al cerrar cada pedido en modo Director, o con «Sincronizar ahora» en Ajustes → Director.</p>
          </div>
        ) : (
          <div className="dv-body">
            <div className="dv-card dv-map-card">
              <div className="dv-card-h">
                <h4>
                  <Icon path={ICONS.map} />
                  Grafo del vault
                </h4>
                <span className="dv-count dv-num">{notes.length} notas</span>
                <span className="dv-sp" />
                <span className="dv-legend-inline">
                  {counts.map((entry) => (
                    <span key={entry.folder}>
                      <i className={`dv-dot is-${entry.folder}`} />
                      {folderLabel(entry.folder)} {entry.count}
                    </span>
                  ))}
                </span>
              </div>
              <DirectorGraph notes={notes} selected={openNote} query={query.trim()} onSelect={setOpenNote} />
            </div>
            <div className="dv-insp">
              <div className="dv-card">{note ? <DirectorNote note={note} notes={notes} onOpen={setOpenNote} /> : <p className="dv-none">Elige una nota del grafo.</p>}</div>
            </div>
          </div>
        )}
      </div>
    );
  }

  if (director.isPending) {
    return (
      <div className="dv">
        {header}
        <div className="dv-card dv-map-card">
          <div className="dv-map is-loading">
            {[{ l: 0, t: 0, w: 42, h: 62 }, { l: 0, t: 63, w: 42, h: 37 }, { l: 43, t: 0, w: 33, h: 50 }, { l: 77, t: 0, w: 23, h: 50 }, { l: 43, t: 51, w: 57, h: 49 }].map((box) => (
              <span key={`${box.l}:${box.t}`} className="dv-sk" style={{ left: `${box.l}%`, top: `${box.t}%`, width: `${box.w}%`, height: `${box.h}%` }} />
            ))}
          </div>
          <p className="dv-dim">Leyendo el historial del Director…</p>
        </div>
      </div>
    );
  }

  if (director.isError || !director.data) {
    return (
      <div className="dv">
        {header}
        <div className="dv-err">
          <Icon path={ICONS.alert} size={18} />
          <p>
            No pude leer lo que sabe el Director de este proyecto.
            <small>{director.error instanceof Error ? director.error.message : "El servidor no respondió."}</small>
          </p>
          <button type="button" className="dv-btn is-sm" onClick={() => void director.refetch()}>
            <Icon path={ICONS.retry} />
            Reintentar
          </button>
        </div>
      </div>
    );
  }

  const state = director.data;
  const stats = fileStatsOf(state, workspace?.path ?? null);
  const tasks = parseTasks(state.files.progreso.text);
  const doneCount = tasks.filter((task) => task.isDone).length;
  const pendingCount = tasks.length - doneCount;
  const percent = tasks.length ? Math.round((doneCount / tasks.length) * 100) : null;
  const stack = stackOf(state.files.contexto.text);
  const isEmpty = !state.history.length && !stats.length;

  if (isEmpty) {
    return (
      <div className="dv">
        {header}
        <div className="dv-card dv-map-card">
          <div className="dv-map">
            {[{ l: 0, t: 0, w: 42, h: 100, label: "Lo más tocado" }, { l: 43, t: 0, w: 57, h: 60, label: "Módulos" }, { l: 43, t: 61, w: 30, h: 39, label: "" }, { l: 74, t: 61, w: 26, h: 39, label: "" }].map((box) => (
              <span key={`${box.l}:${box.t}`} className="dv-cell is-ghost" style={{ left: `${box.l}%`, top: `${box.t}%`, width: `${box.w}%`, height: `${box.h}%` }}>
                <span className="dv-fn">{box.label}</span>
                {box.label ? <span className="dv-fb">0 toques</span> : null}
              </span>
            ))}
          </div>
          <p className="dv-empty-text">El Director todavía no trabajó en {workspace?.name ?? "este proyecto"}. Los archivos se pintarán aquí a medida que los toque, con lo que aprenda de cada uno.</p>
          <button type="button" className="dv-btn is-pri" onClick={() => void askDirector()}>
            Hacer un pedido en modo Director
          </button>
        </div>
      </div>
    );
  }

  // Until a run touches the repo, the map paints by lessons (all "0 toques" says nothing).
  const metric: HeatMetric = chosenMetric ?? (stats.some((stat) => stat.touches) ? "touches" : "lessons");
  const normalizedQuery = query.trim().toLowerCase();
  const visible = stats.filter((stat) => !normalizedQuery || stat.path.toLowerCase().includes(normalizedQuery) || stat.lessons.some((lesson) => lesson.text.toLowerCase().includes(normalizedQuery)));
  const ranked = [...visible].sort((first, second) => metricOf(second, metric) - metricOf(first, metric) || second.touches - first.touches);
  const shown = ranked.slice(0, MAX_CELLS);
  const rest = ranked.slice(MAX_CELLS);
  const maxValue = Math.max(1, ...shown.map((stat) => metricOf(stat, metric)));
  // Every file gets a sliver (+1), so a file with 0 on the chosen measure still shows.
  const cells = squarify(shown.map((stat) => ({ item: stat, value: metricOf(stat, metric) + 1 })), MAP_WIDTH, MAP_HEIGHT);
  const selected = stats.find((stat) => stat.path === selectedPath) ?? ranked[0] ?? null;
  const runs = [...state.history].sort((first, second) => first.endedAt - second.endedAt);
  const firstAt = runs[0]?.endedAt ?? 0;
  const lastAt = runs.at(-1)?.endedAt ?? firstAt;
  const span = Math.max(1, lastAt - firstAt);
  const xOf = (at: number) => (runs.length < 2 ? 50 : 2 + ((at - firstAt) / span) * 96);
  const selectedRuns = new Set(selected?.runs ?? []);
  const doneRuns = selected?.runs.filter((run) => run.state === "finished").length ?? 0;
  const otherRuns = (selected?.runs.length ?? 0) - doneRuns;
  const searchLessons = normalizedQuery ? (selected?.lessons ?? []).filter((lesson) => lesson.text.toLowerCase().includes(normalizedQuery)) : selected?.lessons ?? [];

  const openRun = (sessionId: string | null) => {
    if (!sessionId || !activeId) return;
    void navigate({ to: "/w/$workspaceId/s/$sessionId", params: { workspaceId: activeId, sessionId } });
  };

  return (
    <div className="dv">
      {header}
      <div className="dv-strip">
        <div>
          <small>Stack</small>
          <div className="dv-val dv-trunc">{stack ?? <span className="dv-dim">Todavía sin contexto</span>}</div>
        </div>
        <div>
          <small>Se verifica con</small>
          <div className="dv-val">{state.config.verifyCommand ? <span className="dv-code dv-trunc">{state.config.verifyCommand}</span> : <span className="dv-dim">Lo que use el proyecto</span>}</div>
        </div>
        <div>
          <small>Progreso</small>
          <div className="dv-val">
            {percent === null ? (
              <span className="dv-dim">Sin tareas en PROGRESO</span>
            ) : (
              <>
                <b className="dv-num">{percent} %</b>
                <span className="dv-bar">
                  <i style={{ width: `${percent}%` }} />
                </span>
                <span className="dv-dim dv-num">{pendingCount} pendientes</span>
              </>
            )}
          </div>
        </div>
      </div>

      <div className="dv-body">
        <div className="dv-card dv-map-card">
          <div className="dv-card-h">
            <h4>
              <Icon path={ICONS.map} />
              Mapa del proyecto
            </h4>
            <span className="dv-sp" />
            <div className="dv-chips" role="radiogroup" aria-label="Pintar por">
              {METRICS.map((option) => (
                <button key={option.id} type="button" role="radio" aria-checked={metric === option.id} className="dv-chip" onClick={() => setMetric(option.id)}>
                  {option.label}
                </button>
              ))}
            </div>
          </div>
          <div className="dv-map">
            {cells.map((cell) => {
              const stat = cell.item;
              const heat = MIN_HEAT + (metricOf(stat, metric) / maxValue) * (MAX_HEAT - MIN_HEAT);
              const isRoomy = cell.width * cell.height > LABEL_MIN_AREA;
              return (
                <button
                  key={stat.path}
                  type="button"
                  className={`dv-cell${heat > HOT_SHARE ? " is-hot" : ""}${selected?.path === stat.path ? " is-sel" : ""}`}
                  style={{ left: `${(cell.left / MAP_WIDTH) * 100}%`, top: `${cell.top}%`, width: `${(cell.width / MAP_WIDTH) * 100}%`, height: `${cell.height}%`, "--heat": `${Math.round(heat * 100)}%` } as CSSProperties}
                  title={`${stat.path} · ${countOf(stat.touches, "toque", "toques")} · ${countOf(stat.lessons.length, "lección", "lecciones")} · ${stat.errors} con error`}
                  onClick={() => setSelectedPath(stat.path)}
                >
                  <span>
                    <span className="dv-fn">{stat.name}</span>
                    {isRoomy && stat.folder ? <span className="dv-fp">{stat.folder}</span> : null}
                  </span>
                  <span className="dv-fb">
                    {metric === "touches" ? (isRoomy ? countOf(stat.touches, "toque", "toques") : stat.touches) : metric === "lessons" ? (isRoomy ? countOf(stat.lessons.length, "lección", "lecciones") : stat.lessons.length) : `${stat.errors}${isRoomy ? " con error" : ""}`}
                    <span className="dv-sp" />
                    {stat.lessons.length && metric !== "lessons" ? (
                      <span className="dv-lb">
                        <Icon path={ICONS.bulb} size={11} />
                        {stat.lessons.length}
                      </span>
                    ) : null}
                  </span>
                </button>
              );
            })}
          </div>
          <div className="dv-legend">
            <span>Menos</span>
            <span className="dv-scale">
              {[7, 25, 45, 65, 85].map((share) => (
                <i key={share} style={{ background: `color-mix(in srgb, var(--ink) ${share}%, var(--dv-surface))` }} />
              ))}
            </span>
            <span>Más</span>
            <span className="dv-sp" />
            {rest.length ? <span>+ {rest.length} archivos más con menos {metric === "touches" ? "toques" : metric === "lessons" ? "lecciones" : "errores"}</span> : null}
            {!visible.length ? <span>Nada coincide con «{query}»</span> : null}
          </div>
        </div>

        <div className="dv-insp">
          {selected ? (
            <>
              <div className="dv-card">
                <div className="dv-row">
                  <span className="dv-file is-on">{selected.name}</span>
                  <span className="dv-sp" />
                  <button type="button" className="dv-btn is-sm is-ico" aria-label="Copiar la ruta" title="Copiar la ruta" onClick={() => void navigator.clipboard?.writeText(selected.path)}>
                    <Icon path={ICONS.copy} />
                  </button>
                </div>
                <p className="dv-path">{selected.path}</p>
                <div className="dv-stats">
                  <span>
                    <b className="dv-num">{selected.touches}</b> {selected.touches === 1 ? "toque" : "toques"}
                  </span>
                  <span>
                    <b className="dv-num">{selected.lessons.length}</b> {selected.lessons.length === 1 ? "lección" : "lecciones"}
                  </span>
                  <span>
                    <b className="dv-num">{selected.errors}</b> con error
                  </span>
                </div>
              </div>
              <h5>
                <Icon path={ICONS.bulb} />
                Lo que aprendió aquí
              </h5>
              {searchLessons.length ? (
                searchLessons.map((lesson) => <Lesson key={lesson.id} lesson={lesson} query={query.trim()} />)
              ) : (
                <p className="dv-none">Ninguna lección de APRENDIDO nombra {selected.name}{normalizedQuery ? ` con «${query}»` : ""}.</p>
              )}
              <h5>
                <Icon path={ICONS.check} />
                Pendiente aquí
              </h5>
              {selected.pending.length ? (
                <div className="dv-card is-tight">
                  {selected.pending.map((task) => (
                    <div key={task.text} className="dv-check">
                      <span className="dv-box" />
                      <span>{task.text}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="dv-none">Nada pendiente que nombre este archivo.</p>
              )}
            </>
          ) : (
            <p className="dv-none">Elige un archivo del mapa.</p>
          )}
        </div>
      </div>

      {state.config.ecc?.instincts && state.ecc?.instincts.length ? (
        <div className="dv-card">
          <div className="dv-card-h">
            <h4>
              <Icon path={ICONS.bulb} />
              Instintos de ECC
            </h4>
            <span className="dv-count dv-num">{state.ecc.instincts.length}</span>
            <span className="dv-sp" />
            <span className="dv-dim">Lo que el observador de ECC aprendió de este proyecto</span>
          </div>
          <div className="dv-instincts">
            {state.ecc.instincts
              .filter((instinct) => !normalizedQuery || `${instinct.trigger} ${instinct.action}`.toLowerCase().includes(normalizedQuery))
              .slice(0, 12)
              .map((instinct) => (
                <div key={instinct.id} className="dv-instinct">
                  <span className="dv-conf" title={`Confianza ${instinct.confidence.toFixed(2)}`}>
                    <i style={{ width: `${Math.round(instinct.confidence * 100)}%` }} />
                  </span>
                  <span className="dv-instinct-text">
                    <b>{instinct.trigger || instinct.id}</b>
                    <span>
                      {instinct.action.split(/(`[^`]+`)/g).map((part, index) => (/^`[^`]+`$/.test(part) ? <code key={index}>{part.slice(1, -1)}</code> : part))}
                    </span>
                  </span>
                  {instinct.domain ? <span className="dv-file">{instinct.domain}</span> : null}
                </div>
              ))}
          </div>
        </div>
      ) : null}
      <div className="dv-card dv-tl-card">
        <div className="dv-card-h">
          <h4>
            <Icon path={ICONS.clock} />
            {selected ? (
              <>
                Corridas que tocaron <span className="dv-mono">{selected.name}</span>
              </>
            ) : (
              "Corridas"
            )}
          </h4>
          <span className="dv-count dv-num">
            {selected ? `${selected.runs.length} de ${runs.length}` : runs.length}
          </span>
          <span className="dv-sp" />
          {doneRuns ? <span className="dv-pill is-ok">{doneRuns} {doneRuns === 1 ? "terminada" : "terminadas"}</span> : null}
          {otherRuns ? <span className="dv-pill is-stop">{otherRuns} con error o detenidas</span> : null}
        </div>
        <div className="dv-tl">
          {runs.map((run) => (
            <button
              key={run.runId}
              type="button"
              className={`dv-d is-${stateClass(run.state)}${selected && !selectedRuns.has(run) ? " is-mute" : ""}`}
              style={{ "--x": `${xOf(run.endedAt)}%` } as CSSProperties}
              title={`${shortDate(run.endedAt)} · ${run.title}${run.files.length ? ` · ${run.files.length} archivos` : ""}${run.sessionId ? " · clic para abrir la sesión" : ""}`}
              onClick={() => openRun(run.sessionId)}
            />
          ))}
          {runs.length ? (
            <>
              <span className="dv-t" style={{ "--x": "2%" } as CSSProperties}>
                {shortDate(firstAt)}
              </span>
              {runs.length > 1 ? (
                <span className="dv-t" style={{ "--x": "98%" } as CSSProperties}>
                  {shortDate(lastAt)}
                </span>
              ) : null}
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
};
