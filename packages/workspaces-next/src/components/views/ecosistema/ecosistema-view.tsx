import { queryOptions, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { type CSSProperties, useState } from "react";
import { apiRequest } from "@/api/client";
import { notify } from "@/components/notify/notify";
import { escapeHtml } from "@/components/thread/utils/escape-html";
import { useLiveEvent } from "@/live/use-live-event";
import "@/styles/ecosistema-view.css";

interface EcosistemaApp {
  nombre: string;
  descripcion?: string;
  url?: string;
  github?: string;
  color?: string;
}

const QUERY_KEY = ["ecosistema"];
const EMPTY_APP: EcosistemaApp = { nombre: "", descripcion: "", url: "", github: "", color: "#FF7A59" };
const ecosistemaQuery = queryOptions({ queryKey: QUERY_KEY, queryFn: ({ signal }) => apiRequest<{ apps: EcosistemaApp[] }>("/ecosistema", { signal }) });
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

  const open = (index: number | "new") => {
    setDraft(index === "new" ? EMPTY_APP : { ...EMPTY_APP, ...apps[index] });
    setEditing(index);
  };
  const submit = () => {
    const app = { ...draft, nombre: draft.nombre.trim() };
    if (!app.nombre) return;
    save(editing === "new" ? [...apps, app] : apps.map((current, index) => (index === editing ? app : current)));
  };
  const remove = (index: number) => save(apps.filter((_, current) => current !== index));
  const field = (key: keyof EcosistemaApp, label: string, placeholder: string) => (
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
      <label className="cv-field eco-color">
        <span>Color</span>
        <input type="color" value={draft.color || "#FF7A59"} onChange={(event) => setDraft({ ...draft, color: event.target.value })} />
      </label>
      <div className="cv-port-actions">
        <button type="button" className="cv-btn" onClick={() => setEditing(null)}>
          Cancelar
        </button>
        <button type="submit" className="cv-btn is-primary" disabled={!draft.nombre.trim() || isSaving}>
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
          <button type="button" className="cv-btn is-primary" onClick={() => open("new")}>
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
