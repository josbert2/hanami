import { queryOptions, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { type CSSProperties, useState } from "react";
import { apiRequest } from "@/api/client";
import { workspacesQuery } from "@/api/queries";
import { useOpenWorkspace } from "@/components/sidebar/use-open-workspace";
import { notify } from "@/components/notify/notify";
import { escapeHtml } from "@/components/thread/utils/escape-html";
import { useLiveEvent } from "@/live/use-live-event";
import "@/styles/ecosistema-view.css";

interface EcosistemaApp {
  nombre: string;
  descripcion?: string;
  url?: string;
  github?: string;
  imagen?: string;
  workspaceId?: string;
  color?: string;
  // Filled in by the server: the workspace the app opens in (linked, or found by its GitHub repo).
  workspace?: { id: string; name: string; path: string } | null;
}

const QUERY_KEY = ["ecosistema"];
const EMPTY_APP: EcosistemaApp = { nombre: "", descripcion: "", url: "", github: "", imagen: "", workspaceId: "", color: "#FF7A59" };
const ecosistemaQuery = queryOptions({ queryKey: QUERY_KEY, queryFn: ({ signal }) => apiRequest<{ apps: EcosistemaApp[] }>("/ecosistema", { signal }) });
// A file name is one of the server's pictures; anything else is already a URL.
const imageSrc = (imagen: string) => (/^https?:\/\//.test(imagen) ? imagen : `/api/ecosistema/imagen/${encodeURIComponent(imagen)}`);
const readAsDataUrl = (file: File) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error ?? new Error("No pude leer la imagen"));
    reader.readAsDataURL(file);
  });
const shortUrl = (url: string) => url.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");

// Ecosistema: your apps (Mochi Herdr, the browser, Workspaces…) with their site and their GitHub at hand. The same
// list shows in Herdr's Ecosistema panel; it lives in the server (~/.config/react-scan-lens/ecosistema.json).
export const EcosistemaView = () => {
  const queryClient = useQueryClient();
  const { data, isPending } = useQuery(ecosistemaQuery);
  const apps = data?.apps ?? [];
  // Which card is open in the form: an index, "new", or none.
  const [editing, setEditing] = useState<number | "new" | null>(null);
  const [draft, setDraft] = useState<EcosistemaApp>(EMPTY_APP);

  useLiveEvent("ecosistema", () => void queryClient.invalidateQueries({ queryKey: QUERY_KEY }));
  const { mutate: save, isPending: isSaving } = useMutation({
    mutationFn: (next: EcosistemaApp[]) => apiRequest<{ apps: EcosistemaApp[] }>("/ecosistema", { method: "PUT", body: { apps: next } }),
    onSuccess: (result) => {
      queryClient.setQueryData(QUERY_KEY, result);
      setEditing(null);
    },
    onError: (error) => notify({ kind: "error", title: "No pude guardar el ecosistema", body: escapeHtml(error.message) }),
  });

  const { data: workspaces = [] } = useQuery(workspacesQuery);
  const openWorkspace = useOpenWorkspace();
  const [openingIndex, setOpeningIndex] = useState<number | null>(null);
  // Opens the app's project in Workspaces, with its sessions, context and git; if it has none yet, the server clones
  // its repo into ~/dev and makes it a workspace first.
  const openInWorkspaces = async (index: number) => {
    setOpeningIndex(index);
    try {
      const { workspaceId, created } = await apiRequest<{ workspaceId: string; created: boolean }>("/ecosistema/abrir", { method: "POST", body: { index } });
      if (created) await queryClient.invalidateQueries({ queryKey: ["workspaces"] });
      await openWorkspace(workspaceId);
    } catch (error) {
      notify({ kind: "error", title: "No pude abrirlo en Workspaces", body: escapeHtml(error instanceof Error ? error.message : String(error)) });
    } finally {
      setOpeningIndex(null);
    }
  };
  const [isUploading, setUploading] = useState(false);
  const pickImage = async (file: File | undefined) => {
    if (!file) return;
    setUploading(true);
    try {
      const { imagen } = await apiRequest<{ imagen: string }>("/ecosistema/imagen", { method: "POST", body: { nombre: draft.nombre, data: await readAsDataUrl(file) } });
      setDraft((current) => ({ ...current, imagen }));
    } catch (error) {
      notify({ kind: "error", title: "No pude subir la imagen", body: escapeHtml(error instanceof Error ? error.message : String(error)) });
    } finally {
      setUploading(false);
    }
  };

  const open = (index: number | "new") => {
    setDraft(index === "new" ? EMPTY_APP : { ...EMPTY_APP, ...apps[index] });
    setEditing(index);
  };
  const submit = () => {
    const { workspace: _resolved, ...app } = { ...draft, nombre: draft.nombre.trim() };
    if (!app.nombre) return;
    save(editing === "new" ? [...apps, app] : apps.map((current, index) => (index === editing ? app : current)));
  };
  const remove = (index: number) => save(apps.filter((_, current) => current !== index));
  const field = (key: "nombre" | "descripcion" | "url" | "github", label: string, placeholder: string) => (
    <label className="cv-field">
      <span>{label}</span>
      <input className="cv-input" value={draft[key] ?? ""} placeholder={placeholder} onChange={(event) => setDraft({ ...draft, [key]: event.target.value })} />
    </label>
  );

  const form = (
    <form
      className="eco-form"
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      {field("nombre", "Nombre", "Mochi Herdr")}
      {field("descripcion", "Descripción", "Para qué es")}
      {field("url", "Web", "https://…")}
      {field("github", "GitHub", "https://github.com/…")}
      <div className="cv-field">
        <span>Imagen</span>
        <div className="eco-image-pick">
          <div className="eco-cover is-small" style={{ "--eco-color": draft.color || "var(--dim-3)" } as CSSProperties}>
            {draft.imagen ? <img src={imageSrc(draft.imagen)} alt="" /> : <span>{draft.nombre.trim().charAt(0).toUpperCase() || "?"}</span>}
          </div>
          <label className="cv-btn eco-file">
            {isUploading ? "Subiendo…" : draft.imagen ? "Cambiar" : "Elegir imagen"}
            <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" hidden onChange={(event) => void pickImage(event.target.files?.[0])} />
          </label>
          {draft.imagen ? (
            <button type="button" className="cv-btn" onClick={() => setDraft({ ...draft, imagen: "" })}>
              Quitar
            </button>
          ) : null}
        </div>
      </div>
      <label className="cv-field">
        <span>Workspace</span>
        <select value={draft.workspaceId ?? ""} onChange={(event) => setDraft({ ...draft, workspaceId: event.target.value })}>
          <option value="">Automático (por su GitHub)</option>
          {workspaces
            .filter((workspace) => !workspace.archived)
            .map((workspace) => (
              <option key={workspace.id} value={workspace.id}>
                {workspace.name}
              </option>
            ))}
        </select>
      </label>
      <label className="cv-field eco-color">
        <span>Color</span>
        <input type="color" value={draft.color || "#FF7A59"} onChange={(event) => setDraft({ ...draft, color: event.target.value })} />
      </label>
      <div className="cv-port-actions">
        <button type="button" className="cv-btn" onClick={() => setEditing(null)}>
          Cancelar
        </button>
        <button type="submit" className="cv-btn is-primary" disabled={!draft.nombre.trim() || isSaving || isUploading}>
          Guardar
        </button>
      </div>
    </form>
  );

  return (
    <section className="copy-view" id="ecosistema-view">
      <header className="cv-head">
        <div className="cv-title">
          <h1>Ecosistema</h1>
          <span className="cv-status" data-tone="ok">
            <i />
            {apps.length === 1 ? "1 app" : `${apps.length} apps`}
          </span>
        </div>
        <div className="cv-actions">
          <button type="button" className="eco-add" onClick={() => open("new")}>
            Agregar app
          </button>
        </div>
      </header>
      <div className="cv-body eco-body">
        {isPending ? <p className="eco-empty">Cargando…</p> : null}
        {!isPending && !apps.length && editing === null ? <p className="eco-empty">Todavía no hay apps. Agrega la primera.</p> : null}
        <div className="eco-grid">
          {editing === "new" ? <article className="eco-card is-editing">{form}</article> : null}
          {apps.map((app, index) =>
            editing === index ? (
              <article key={`${app.nombre}-${index}`} className="eco-card is-editing">
                {form}
              </article>
            ) : (
              <article key={`${app.nombre}-${index}`} className="eco-card" style={{ "--eco-color": app.color || "var(--dim-3)" } as CSSProperties}>
                <a className="eco-cover" href={app.url || app.github || undefined} target="_blank" rel="noreferrer" tabIndex={-1} aria-hidden>
                  {app.imagen ? <img src={imageSrc(app.imagen)} alt="" loading="lazy" /> : <span>{app.nombre.charAt(0).toUpperCase()}</span>}
                </a>
                <div className="eco-card-head">
                  <i className="eco-dot" />
                  <strong>{app.nombre}</strong>
                  <button type="button" className="eco-icon-btn" title="Editar" onClick={() => open(index)}>
                    Editar
                  </button>
                  <button type="button" className="eco-icon-btn is-danger" title={`Quitar ${app.nombre}`} onClick={() => remove(index)}>
                    Quitar
                  </button>
                </div>
                {app.descripcion ? <p>{app.descripcion}</p> : null}
                {app.workspace || app.github ? (
                  <button type="button" className="eco-open" disabled={openingIndex !== null} title={app.workspace ? `Abrir ${app.workspace.path}` : `Usa tu clon de ${app.github} (o lo clona en ~/dev) y lo abre como workspace`} onClick={() => void openInWorkspaces(index)}>
                    {openingIndex === index ? (app.workspace ? "Abriendo…" : "Preparando…") : app.workspace ? `Abrir en Workspaces · ${app.workspace.name}` : "Crear workspace y abrir"}
                  </button>
                ) : null}
                <div className="eco-links">
                  {app.url ? (
                    <a href={app.url} target="_blank" rel="noreferrer">
                      {shortUrl(app.url)}
                    </a>
                  ) : null}
                  {app.github ? (
                    <a href={app.github} target="_blank" rel="noreferrer">
                      GitHub · {shortUrl(app.github).replace(/^github\.com\//, "")}
                    </a>
                  ) : null}
                </div>
              </article>
            ),
          )}
        </div>
      </div>
    </section>
  );
};
