import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { apiRequest } from "@/api/client";
import { renderMarkdown } from "@/components/thread/markdown/render-markdown";

// «Contexto» del proyecto, como en Claude: los archivos a la izquierda (con buscador y cuánto ocupan) y el elegido a la
// derecha, renderizado o como texto (GET /api/proyectos/:id/archivos/:name).

export interface ProjectFile {
  name: string;
  size: number;
  modifiedAt?: number;
}

interface FileContent extends ProjectFile {
  text: string | null;
}

// Lo que cabe en el contexto de un chat (tokens), con ~4 bytes por token.
const PROJECT_CAPACITY_TOKENS = 200_000;

const IMAGE_FILE = /\.(png|jpe?g|gif|webp|avif|svg)$/i;
const PDF_FILE = /\.pdf$/i;

const kindOf = (name: string) => (name.includes(".") ? name.split(".").pop()!.toUpperCase() : "");
// El servidor guarda los espacios como guiones (el @import del CLAUDE.md se corta en un espacio); aquí vuelven.
const titleOf = (name: string) => (name.includes(".") ? name.slice(0, name.lastIndexOf(".")) : name).replace(/-/g, " ");
const sizeKb = (bytes: number) => (bytes < 1024 * 1024 ? `${(bytes / 1000).toFixed(1)} kB` : `${(bytes / 1000 / 1000).toFixed(1)} MB`);
const dateEs = (time?: number) => (time ? new Date(time).toLocaleDateString("es", { day: "numeric", month: "short" }).replace(".", "") : "");

const DocIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M14 3H8a3 3 0 0 0-3 3v12a3 3 0 0 0 3 3h8a3 3 0 0 0 3-3V8l-5-5Z" />
    <path d="M14 3v5h5" />
  </svg>
);

export const ProjectContextModal = ({ projectId, files, initial, onClose }: { projectId: string; files: ProjectFile[]; initial?: string; onClose: () => void }) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [selected, setSelected] = useState(initial ?? files[0]?.name ?? "");
  const [isSearching, setIsSearching] = useState(false);
  const [query, setQuery] = useState("");
  const [mode, setMode] = useState<"preview" | "code">("preview");
  const shown = files.filter((file) => !query || file.name.toLowerCase().includes(query.toLowerCase()));
  const content = useQuery({
    queryKey: ["proyectos", projectId, "archivo", selected],
    queryFn: ({ signal }) => apiRequest<FileContent>(`/proyectos/${projectId}/archivos/${encodeURIComponent(selected)}`, { signal }),
    enabled: Boolean(selected),
  });

  useEffect(() => dialogRef.current?.showModal(), []);
  useEffect(() => {
    if (!files.some((file) => file.name === selected)) setSelected(files[0]?.name ?? "");
  }, [files, selected]);

  const current = files.find((file) => file.name === selected);
  const totalBytes = files.reduce((sum, file) => sum + file.size, 0);
  const usedPercent = Math.min(100, Math.max(totalBytes ? 1 : 0, Math.round((totalBytes / 4 / PROJECT_CAPACITY_TOKENS) * 100)));
  const isMarkdown = /\.mdx?$/i.test(selected);
  const text = content.data?.text;
  // Imágenes y PDF se ven tal cual; el modificado va en la URL para no mostrar una copia vieja si se reemplaza.
  const rawUrl = `/api/proyectos/${projectId}/archivos/${encodeURIComponent(selected)}?raw=1&v=${current?.modifiedAt ?? 0}`;
  const media = IMAGE_FILE.test(selected) ? "image" : PDF_FILE.test(selected) ? "pdf" : null;

  return (
    <dialog ref={dialogRef} className="proyectos-ctx" aria-label="Contexto del proyecto" onClose={onClose}>
      <aside className="proyectos-ctx-files">
        <header>
          {isSearching ? (
            <input autoFocus value={query} onChange={(event) => setQuery(event.target.value)} onBlur={() => !query && setIsSearching(false)} placeholder="Buscar archivos" aria-label="Buscar archivos" />
          ) : (
            <strong>Contexto</strong>
          )}
          <button type="button" className="proyectos-icon-btn" aria-label="Buscar archivos" onClick={() => setIsSearching(true)}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="11" cy="11" r="6.5" />
              <path d="m16 16 4 4" />
            </svg>
          </button>
        </header>
        <p className="proyectos-ctx-label">Nombre</p>
        <ul>
          {shown.map((file) => (
            <li key={file.name}>
              <button type="button" aria-current={file.name === selected || undefined} onClick={() => setSelected(file.name)}>
                <DocIcon />
                <span>{titleOf(file.name)}</span>
                <em>{kindOf(file.name)}</em>
              </button>
            </li>
          ))}
          {!shown.length ? <li className="proyectos-ctx-none">{files.length ? "Ningún archivo coincide." : "Todavía no hay archivos."}</li> : null}
        </ul>
        <footer>
          <div className="proyectos-ctx-meter" role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={usedPercent} aria-label="Capacidad del proyecto">
            <i style={{ width: `${usedPercent}%` }} />
          </div>
          <p title="Cuánto del contexto de un chat ocupan los archivos (aprox. 4 caracteres por token, sobre 200 mil tokens).">
            {files.length === 1 ? "1 archivo" : `${files.length} archivos`} · {usedPercent}% de la capacidad del proyecto utilizada
          </p>
        </footer>
      </aside>
      <section className="proyectos-ctx-view">
        <header>
          <div className="proyectos-ctx-title">
            <strong>{current ? titleOf(current.name) : "Sin archivo"}</strong>
            {current ? <span>{[kindOf(current.name), sizeKb(current.size), dateEs(current.modifiedAt)].filter(Boolean).join(" · ")}</span> : null}
          </div>
          <div className="proyectos-ctx-modes" role="group" aria-label="Cómo verlo" hidden={Boolean(media)}>
            <button type="button" aria-pressed={mode === "preview"} aria-label="Vista previa" onClick={() => setMode("preview")}>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M2.5 12s3.5-6.5 9.5-6.5 9.5 6.5 9.5 6.5-3.5 6.5-9.5 6.5S2.5 12 2.5 12Z" />
                <circle cx="12" cy="12" r="2.8" />
              </svg>
            </button>
            <button type="button" aria-pressed={mode === "code"} aria-label="Ver como texto" onClick={() => setMode("code")}>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="m8 7-5 5 5 5M16 7l5 5-5 5M14 4l-4 16" />
              </svg>
            </button>
          </div>
          {media && selected ? (
            <a className="proyectos-icon-btn" href={rawUrl} target="_blank" rel="noreferrer" aria-label="Abrir en otra pestaña" title="Abrir en otra pestaña">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M14 4h6v6M20 4l-9 9M18 14v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4" />
              </svg>
            </a>
          ) : null}
          <button type="button" className="proyectos-icon-btn" aria-label="Cerrar" onClick={onClose}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M6 6l12 12M18 6 6 18" />
            </svg>
          </button>
        </header>
        <div className="proyectos-ctx-body">
          {!selected ? (
            <p className="proyectos-ctx-empty">Agrega archivos al proyecto y aparecerán aquí.</p>
          ) : media === "image" ? (
            <div className="proyectos-ctx-media">
              <img src={rawUrl} alt={selected} />
            </div>
          ) : media === "pdf" ? (
            <iframe className="proyectos-ctx-pdf" src={rawUrl} title={selected} />
          ) : content.isLoading ? (
            <p className="proyectos-ctx-empty">Cargando…</p>
          ) : content.isError ? (
            <p className="proyectos-ctx-empty">{content.error.message}</p>
          ) : text == null ? (
            <p className="proyectos-ctx-empty">Este archivo no tiene vista previa. Claude lo abre cuando lo necesita.</p>
          ) : mode === "preview" && isMarkdown ? (
            <article className="proyectos-ctx-doc" dangerouslySetInnerHTML={{ __html: renderMarkdown(text) }} />
          ) : (
            <pre className="proyectos-ctx-code">{text}</pre>
          )}
        </div>
      </section>
    </dialog>
  );
};
