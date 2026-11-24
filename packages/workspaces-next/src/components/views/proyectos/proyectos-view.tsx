import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { type ComponentType, type DragEvent, type FormEvent, useEffect, useRef, useState } from "react";
import { apiRequest } from "@/api/client";
import { sessionsQuery, workspacesQuery } from "@/api/queries";
import type { Workspace } from "@/api/types";
import { composerActions } from "@/components/composer/composer-store";
import { PROMPT_ELEMENT_ID } from "@/components/composer/utils/prompt-element";
import { relativeTime } from "@/utils/relative-time";
import "@/styles/proyectos-view.css";
import { PinIcon } from "@/components/icons/session-icons";
import { useSaveWorkspaceField } from "@/components/sidebar/use-save-workspace-field";
import { ProjectContext, useProjectUpload } from "./project-context";
import { ProjectIcon, ProjectIconPicker } from "./project-icon";
import { useProyectosStore } from "./proyectos-store";

// Proyectos, como en Claude: cada uno es un workspace con carpeta propia y un CLAUDE.md con lo que quieres lograr
// (POST /api/proyectos), así todos sus chats parten del mismo conocimiento. Lista → «Crear un proyecto» → detalle con
// un composer que abre un chat nuevo del proyecto, sus chats y, al lado, las instrucciones.

const dateEs = new Intl.DateTimeFormat("es", { day: "numeric", month: "short" });

type Sort = "recent" | "name";

const activityOf = (workspace: Workspace) => workspace.lastActivity ?? (Date.parse(workspace.createdAt ?? "") || 0);

const BoxIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M3.17 7.44 12 12.55l8.77-5.08M12 21.61v-9.07" />
    <path d="M9.93 2.48 4.59 5.45C3.38 6.12 2.39 7.8 2.39 9.18v5.65c0 1.38.99 3.06 2.2 3.73l5.34 2.97c1.14.63 3.01.63 4.15 0l5.34-2.97c1.21-.67 2.2-2.35 2.2-3.73V9.18c0-1.38-.99-3.06-2.2-3.73l-5.34-2.97c-1.15-.64-3.01-.64-4.15 0Z" />
  </svg>
);

const SearchIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <circle cx="11" cy="11" r="7" />
    <path d="m20 20-3.5-3.5" />
  </svg>
);

const SortIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M7 4v16m0 0-3-3m3 3 3-3M17 20V4m0 0-3 3m3-3 3 3" />
  </svg>
);

const ArrowUpIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M12 19V5m0 0-6 6m6-6 6 6" />
  </svg>
);

const CloseIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M6 6l12 12M18 6 6 18" />
  </svg>
);

const BackIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="m15 18-6-6 6-6" />
  </svg>
);

const RocketIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M14 4c3.5-1.2 6-1 6-1s.2 2.5-1 6c-1.1 3.2-4.4 6.4-7 8l-5-5c1.6-2.6 4.8-5.9 7-8Z" />
    <path d="M7 12 4.5 11 7 8h4M12 17l1 2.5L16 17v-4" />
    <circle cx="15" cy="9" r="1.5" />
    <path d="M6 16c-1.5.5-2.5 2-2.5 4.5C6 20.5 7.5 19.5 8 18" />
  </svg>
);

const PenIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M13.3 5.2 18.8 10.7M4 20l1.2-5L15.6 4.6a2 2 0 0 1 2.8 0l1 1a2 2 0 0 1 0 2.8L9 18.8 4 20Z" />
  </svg>
);

const PlusIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M12 5v14M5 12h14" />
  </svg>
);

const ChatIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M8.5 19H8c-4 0-6-1-6-6V8c0-4 2-6 6-6h8c4 0 6 2 6 6v5c0 4-2 6-6 6h-.5c-.31 0-.61.15-.8.4l-1.5 2c-.66.88-1.74.88-2.4 0l-1.5-2c-.16-.22-.53-.4-.8-.4Z" />
  </svg>
);

const projectDate = (workspace: Workspace) => (workspace.createdAt ? dateEs.format(new Date(workspace.createdAt)).replace(".", "") : "");

interface Draft {
  name: string;
  goal: string;
}

// Ideas para empezar (estado vacío): abren «Crear un proyecto» con el nombre y el objetivo ya escritos.
const STARTERS: (Draft & { title: string; hint: string; Icon: ComponentType })[] = [
  { title: "Investigar un tema", hint: "Fuentes, notas y conclusiones en un solo lugar", name: "Investigación", goal: "Investigar a fondo un tema: juntar fuentes confiables, resumir lo importante y sacar conclusiones con sus pruebas.", Icon: () => <SearchIcon /> },
  { title: "Lanzar un producto", hint: "Del brief a la lista de pendientes", name: "Lanzamiento", goal: "Planear y lanzar un producto: brief, público, mensajes clave, fechas y la lista de pendientes de cada semana.", Icon: () => <RocketIcon /> },
  { title: "Escribir con tu voz", hint: "Borradores que suenan a ti", name: "Escritura", goal: "Escribir textos con mi estilo: artículos, correos y posts. Corrige sin cambiar mi voz y avísame si algo no se entiende.", Icon: () => <PenIcon /> },
];

const CreateDialog = ({ initial, onClose, onCreated }: { initial: Draft; onClose: () => void; onCreated: (workspaceId: string) => void }) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [name, setName] = useState(initial.name);
  const [goal, setGoal] = useState(initial.goal);
  const queryClient = useQueryClient();
  const create = useMutation({
    mutationFn: () => apiRequest<{ workspaceId: string }>("/proyectos", { method: "POST", body: { name, goal } }),
    onSuccess: async ({ workspaceId }) => {
      await queryClient.invalidateQueries({ queryKey: workspacesQuery.queryKey });
      onCreated(workspaceId);
    },
  });
  useEffect(() => {
    dialogRef.current?.showModal();
  }, []);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (name.trim() && !create.isPending) create.mutate();
  };
  return (
    <dialog ref={dialogRef} className="proyectos-create" aria-labelledby="proyectos-create-title" onClose={onClose}>
      <form onSubmit={submit}>
        <header>
          <h2 id="proyectos-create-title">Crear un proyecto</h2>
          <button type="button" className="proyectos-icon-btn" aria-label="Cerrar" onClick={onClose}>
            <CloseIcon />
          </button>
        </header>
        <label>
          <span>¿En qué estás trabajando?</span>
          <input autoFocus value={name} onChange={(event) => setName(event.target.value)} placeholder="Asigna un nombre a tu proyecto" maxLength={80} />
        </label>
        <label>
          <span>¿Qué quieres lograr?</span>
          <textarea value={goal} onChange={(event) => setGoal(event.target.value)} placeholder="Describe tu proyecto, objetivos, tema, etc…" rows={4} />
        </label>
        <p className="proyectos-create-note">Lo que escribas aquí queda en el CLAUDE.md del proyecto: Claude lo lee en cada chat.</p>
        {create.isError ? <p className="proyectos-error">{create.error.message}</p> : null}
        <footer>
          <button type="button" className="proyectos-btn" onClick={onClose}>
            Cancelar
          </button>
          <button type="submit" className="proyectos-btn is-primary" disabled={!name.trim() || create.isPending}>
            {create.isPending ? "Creando…" : "Crear proyecto"}
          </button>
        </footer>
      </form>
    </dialog>
  );
};

const Instructions = ({ project }: { project: Workspace }) => {
  const path = `${project.displayPath ?? project.path}/CLAUDE.md`;
  const queryKey = ["proyectos", project.id, "claude-md"];
  const file = useQuery({ queryKey, queryFn: ({ signal }) => apiRequest<{ text: string }>(`/workspaces/${project.id}/knowledge/file?path=${encodeURIComponent(path)}`, { signal }).then((result) => result.text) });
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState<string | null>(null);
  const save = useMutation({
    mutationFn: (text: string) => apiRequest(`/workspaces/${project.id}/knowledge/file?path=${encodeURIComponent(path)}`, { method: "PUT", body: { text } }),
    onSuccess: (_, text) => {
      queryClient.setQueryData(queryKey, text);
      setDraft(null);
    },
  });
  return (
    <section className="proyectos-side-row">
      <div className="proyectos-side-head">
        <strong>Instrucciones</strong>
        {draft === null ? (
          <button type="button" className="proyectos-link" onClick={() => setDraft(file.data ?? "")} disabled={!file.isSuccess}>
            Editar
          </button>
        ) : null}
      </div>
      {draft === null ? (
        <p className="proyectos-side-text">{file.isLoading ? "Cargando…" : file.isError ? "No se pudo leer el CLAUDE.md." : file.data?.trim() || "Sin instrucciones todavía."}</p>
      ) : (
        <div className="proyectos-edit">
          <textarea value={draft} onChange={(event) => setDraft(event.target.value)} rows={10} autoFocus aria-label="CLAUDE.md del proyecto" />
          {save.isError ? <p className="proyectos-error">{save.error.message}</p> : null}
          <div className="proyectos-edit-actions">
            <button type="button" className="proyectos-btn" onClick={() => setDraft(null)}>
              Cancelar
            </button>
            <button type="button" className="proyectos-btn is-primary" onClick={() => save.mutate(draft)} disabled={save.isPending}>
              {save.isPending ? "Guardando…" : "Guardar"}
            </button>
          </div>
        </div>
      )}
    </section>
  );
};

// Fijar un proyecto (como en Claude): va primero en la lista y queda debajo de «Proyectos» en la barra lateral.
const PinButton = ({ project, className }: { project: Workspace; className: string }) => {
  const { mutate: saveField } = useSaveWorkspaceField();
  return (
    <button
      type="button"
      className={className}
      aria-pressed={Boolean(project.pinned)}
      aria-label={project.pinned ? `Desfijar ${project.name}` : `Fijar ${project.name}`}
      title={project.pinned ? "Desfijar" : "Fijar en la barra lateral"}
      onClick={(event) => {
        event.stopPropagation();
        saveField({ workspaceId: project.id, changes: { pinned: !project.pinned } });
      }}
    >
      <PinIcon />
    </button>
  );
};

const ProjectDetail = ({ project, onBack }: { project: Workspace; onBack: () => void }) => {
  const navigate = useNavigate();
  const [isPickingIcon, setPickingIcon] = useState(false);
  const sessions = useQuery(sessionsQuery(project.id));
  const [text, setText] = useState("");
  const goal = project.project?.goal ?? "";
  // Soltar archivos en cualquier parte del detalle los agrega al proyecto; mientras se arrastra, un aviso lo dice.
  // dragenter/dragleave saltan en cada hijo, así que se cuenta la profundidad.
  const uploader = useProjectUpload(project.id);
  const dragDepth = useRef(0);
  // La vista tiene su propio scroll: el velo se fija a su caja visible.
  const [dropBox, setDropBox] = useState<DOMRect | null>(null);
  const hasFiles = (event: DragEvent) => event.dataTransfer.types.includes("Files");

  // Un chat nuevo del proyecto: abre su página de sesión nueva con el texto en el composer y lo envía.
  const start = async (event: FormEvent) => {
    event.preventDefault();
    const message = text.trim();
    await navigate({ to: "/w/$workspaceId", params: { workspaceId: project.id } });
    if (!message) return document.getElementById(PROMPT_ELEMENT_ID)?.focus();
    composerActions().setText(message);
    for (let tries = 0; tries < 40; tries += 1) {
      const send = document.querySelector<HTMLButtonElement>('#send[data-mode="send"]');
      if (send && document.getElementById(PROMPT_ELEMENT_ID)) {
        send.click();
        return;
      }
      await new Promise((done) => setTimeout(done, 50));
    }
    document.getElementById(PROMPT_ELEMENT_ID)?.focus();
  };

  const list = sessions.data ?? [];
  return (
    <div
      className="proyectos-detail"
      onDragEnter={(event) => {
        if (!hasFiles(event)) return;
        dragDepth.current += 1;
        if (!dropBox) setDropBox(event.currentTarget.closest(".proyectos-view")?.getBoundingClientRect() ?? null);
      }}
      onDragOver={(event) => {
        if (!hasFiles(event)) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = "copy";
      }}
      onDragLeave={(event) => {
        if (!hasFiles(event)) return;
        dragDepth.current = Math.max(0, dragDepth.current - 1);
        if (!dragDepth.current) setDropBox(null);
      }}
      onDrop={(event) => {
        if (!hasFiles(event)) return;
        event.preventDefault();
        dragDepth.current = 0;
        setDropBox(null);
        const files = [...event.dataTransfer.files];
        if (files.length) uploader.upload.mutate(files);
      }}
    >
      {dropBox ? (
        <div className="proyectos-drop" aria-hidden="true" style={{ left: dropBox.left, top: dropBox.top, width: dropBox.width, height: dropBox.height }}>
          <div className="proyectos-drop-card">
            <svg viewBox="0 0 24 24">
              <path d="M12 15V4M7.5 8.5 12 4l4.5 4.5" />
              <path d="M5 14v3a3 3 0 0 0 3 3h8a3 3 0 0 0 3-3v-3" />
            </svg>
            <strong>Suelta para agregar a «{project.name}»</strong>
            <span>Claude los leerá en cada chat del proyecto</span>
          </div>
        </div>
      ) : null}
      {uploader.upload.isPending ? (
        <p className="proyectos-uploading" role="status">
          Subiendo archivos…
        </p>
      ) : null}
      <button type="button" className="proyectos-back" onClick={onBack}>
        <BackIcon />
        Proyectos
      </button>
      <div className="proyectos-detail-grid">
        <div className="proyectos-detail-main">
          <h1 className="proyectos-title">
            <button type="button" className="proyectos-title-icon" title="Cambiar el ícono" aria-label={`Cambiar el ícono de ${project.name}`} onClick={() => setPickingIcon(true)}>
              <ProjectIcon project={project} />
            </button>
            {project.name}
            {project.project?.example ? <em className="proyectos-pill">Proyecto de ejemplo</em> : null}
            <PinButton project={project} className="proyectos-pin is-title" />
          </h1>
          {isPickingIcon ? <ProjectIconPicker project={project} onClose={() => setPickingIcon(false)} /> : null}
          {goal ? <p className="proyectos-goal">{goal}</p> : null}
          <form className="proyectos-composer" onSubmit={(event) => void start(event)}>
            <textarea
              value={text}
              onChange={(event) => setText(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey) {
                  event.preventDefault();
                  event.currentTarget.form?.requestSubmit();
                }
              }}
              placeholder={`Nueva sesión en ${project.name}`}
              rows={3}
              aria-label={`Nueva sesión en ${project.name}`}
            />
            <div className="proyectos-composer-foot">
              <span>Enter envía · Mayús + Enter, línea nueva</span>
              <button type="submit" className="proyectos-send" aria-label="Empezar el chat" disabled={!text.trim()}>
                <ArrowUpIcon />
              </button>
            </div>
          </form>
          {list.length ? (
            <ul className="proyectos-chats" aria-label="Chats del proyecto">
              {list.map((session) => (
                <li key={session.sessionId}>
                  <button type="button" onClick={() => void navigate({ to: "/w/$workspaceId/s/$sessionId", params: { workspaceId: project.id, sessionId: session.sessionId } })}>
                    <strong>{session.title || "Chat sin título"}</strong>
                    <span>{relativeTime(session.lastModified)}</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : sessions.isSuccess ? (
            <div className="proyectos-empty">
              <ChatIcon />
              <p>Claude usa el mismo conocimiento cada vez que hablas con él en este proyecto.</p>
            </div>
          ) : null}
        </div>
        <aside className="proyectos-side">
          <Instructions project={project} />
          <ProjectContext projectId={project.id} uploader={uploader} />
          <section className="proyectos-side-row">
            <div className="proyectos-side-head">
              <strong>Carpeta</strong>
              <button type="button" className="proyectos-link" onClick={() => void navigator.clipboard?.writeText(project.path ?? "")}>
                Copiar
              </button>
            </div>
            <p className="proyectos-side-text is-mono">{project.displayPath ?? project.path}</p>
          </section>
          <p className="proyectos-side-meta">
            {list.length === 1 ? "1 chat" : `${list.length} chats`}
            {projectDate(project) ? ` · Creado el ${projectDate(project)}` : ""}
          </p>
        </aside>
      </div>
    </div>
  );
};

export const ProyectosView = () => {
  const workspaces = useQuery(workspacesQuery);
  const { openId, setOpenId } = useProyectosStore();
  const [creating, setCreating] = useState<Draft | null>(null);
  const startCreate = (draft: Draft = { name: "", goal: "" }) => setCreating(draft);
  const [query, setQuery] = useState("");
  const [isSearching, setIsSearching] = useState(false);
  const [sort, setSort] = useState<Sort>("recent");
  const projects = (workspaces.data ?? []).filter((workspace) => workspace.project && !workspace.archived);
  const open = projects.find((project) => project.id === openId) ?? null;
  const words = query.trim().toLocaleLowerCase();
  const shown = projects
    .filter((project) => !words || `${project.name} ${project.project?.goal ?? ""}`.toLocaleLowerCase().includes(words))
    .sort((left, right) => Number(Boolean(right.pinned)) - Number(Boolean(left.pinned)) || (sort === "name" ? left.name.localeCompare(right.name, "es") : activityOf(right) - activityOf(left)));

  return (
    <section className="proyectos-view">
      {open ? (
        <ProjectDetail key={open.id} project={open} onBack={() => setOpenId(null)} />
      ) : (
        <div className="proyectos-list-page">
          <header className="proyectos-head">
            <h1 className="proyectos-title">Proyectos</h1>
            <div className="proyectos-tools">
              {isSearching ? (
                <input className="proyectos-search" autoFocus value={query} onChange={(event) => setQuery(event.target.value)} onBlur={() => !query && setIsSearching(false)} placeholder="Buscar proyectos" aria-label="Buscar proyectos" />
              ) : (
                <button type="button" className="proyectos-icon-btn" aria-label="Buscar proyectos" onClick={() => setIsSearching(true)}>
                  <SearchIcon />
                </button>
              )}
              <button type="button" className="proyectos-icon-btn" aria-label={sort === "recent" ? "Ordenar por nombre" : "Ordenar por actividad"} title={sort === "recent" ? "Orden: actividad" : "Orden: nombre"} onClick={() => setSort(sort === "recent" ? "name" : "recent")}>
                <SortIcon />
              </button>
              <button type="button" className="proyectos-btn is-primary" onClick={() => startCreate()}>
                <PlusIcon />
                Nuevo proyecto
              </button>
            </div>
          </header>
          {workspaces.isLoading ? <p className="proyectos-state">Cargando…</p> : null}
          {workspaces.isSuccess && !projects.length ? (
            <div className="proyectos-hero">
              <span className="proyectos-hero-icon">
                <BoxIcon />
              </span>
              <h2>Tu primer proyecto</h2>
              <p>Un proyecto junta chats que comparten el mismo contexto: lo que quieres lograr y tus instrucciones. Claude lo lee cada vez que hablas con él ahí.</p>
              <button type="button" className="proyectos-btn is-primary is-big" onClick={() => startCreate()}>
                <PlusIcon />
                Crear un proyecto
              </button>
              <p className="proyectos-hero-label">O empieza con una idea</p>
              <div className="proyectos-starters">
                {STARTERS.map((starter) => (
                  <button key={starter.title} type="button" className="proyectos-starter" onClick={() => startCreate({ name: starter.name, goal: starter.goal })}>
                    <span className="proyectos-card-icon">
                      <starter.Icon />
                    </span>
                    <strong>{starter.title}</strong>
                    <span>{starter.hint}</span>
                  </button>
                ))}
              </div>
            </div>
          ) : null}
          {projects.length && !shown.length ? <p className="proyectos-state">Ningún proyecto coincide con «{query.trim()}».</p> : null}
          <div className="proyectos-grid">
            {shown.map((project) => (
              <div key={project.id} className="proyectos-card-wrap">
              <PinButton project={project} className="proyectos-pin" />
              <button type="button" className="proyectos-card" onClick={() => setOpenId(project.id)}>
                <span className="proyectos-card-top">
                  <span className="proyectos-card-icon has-image">
                    <ProjectIcon project={project} />
                  </span>
                  <strong>{project.name}</strong>
                </span>
                <span className="proyectos-card-goal">{project.project?.goal || "Sin objetivo escrito todavía."}</span>
                <span className="proyectos-card-foot">
                  <span>
                    {project.sessionCount === 1 ? "1 chat" : `${project.sessionCount ?? 0} chats`}
                    {project.project?.example ? <em className="proyectos-pill">Proyecto de ejemplo</em> : null}
                  </span>
                  <span>{project.lastActivity ? relativeTime(project.lastActivity) : projectDate(project)}</span>
                </span>
              </button>
              </div>
            ))}
          </div>
        </div>
      )}
      {creating ? (
        <CreateDialog
          initial={creating}
          onClose={() => setCreating(null)}
          onCreated={(workspaceId) => {
            setCreating(null);
            setOpenId(workspaceId);
          }}
        />
      ) : null}
    </section>
  );
};
