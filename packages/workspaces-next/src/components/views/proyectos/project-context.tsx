import { queryOptions, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { apiRequest } from "@/api/client";
import { FolderBrowser } from "@/components/dialogs/folder-browser";
import { fetchListing } from "@/components/dialogs/dialogs-queries";
import type { BrowseListing } from "@/components/dialogs/dialogs-types";
import { ProjectContextModal, type ProjectFile } from "./project-context-modal";

// Contexto de un proyecto, como en Claude: su memoria (MEMORY.md), archivos (en su carpeta contexto/) y carpetas extra.
// El servidor los importa en el CLAUDE.md del proyecto, así cada chat los lee (POST /api/proyectos/:id/…).

interface ProjectContextData {
  files: ProjectFile[];
  folders: { path: string; display: string; exists: boolean }[];
  memory: string;
}

const contextQuery = (projectId: string) =>
  queryOptions({ queryKey: ["proyectos", projectId, "contexto"], queryFn: ({ signal }) => apiRequest<ProjectContextData>(`/proyectos/${projectId}/contexto`, { signal }) });

const MAX_FILE_BYTES = 15 * 1024 * 1024;
const sizeEs = (bytes: number) => (bytes < 1024 ? `${bytes} B` : bytes < 1024 * 1024 ? `${Math.round(bytes / 1024)} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`);

const toBase64 = (file: File) =>
  new Promise<string>((done, fail) => {
    const reader = new FileReader();
    reader.onload = () => done(String(reader.result).split(",")[1] ?? "");
    reader.onerror = () => fail(reader.error);
    reader.readAsDataURL(file);
  });

const FileIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M14 3H8a3 3 0 0 0-3 3v12a3 3 0 0 0 3 3h8a3 3 0 0 0 3-3V8l-5-5Z" />
    <path d="M14 3v5h5" />
  </svg>
);

const FolderIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Z" />
  </svg>
);

const RemoveIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M6 6l12 12M18 6 6 18" />
  </svg>
);

const FolderDialog = ({ onClose, onPick }: { onClose: () => void; onPick: (path: string) => void }) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [listing, setListing] = useState<BrowseListing | null>(null);
  const browse = async (path: string) => {
    const next = await fetchListing(path);
    if (next) setListing(next);
  };
  useEffect(() => {
    dialogRef.current?.showModal();
    void browse("~");
  }, []);
  return (
    <dialog ref={dialogRef} className="proyectos-create proyectos-folder-dialog" aria-labelledby="proyectos-folder-title" onClose={onClose}>
      <div className="proyectos-folder-body">
        <header>
          <h2 id="proyectos-folder-title">Agregar una carpeta</h2>
          <button type="button" className="proyectos-icon-btn" aria-label="Cerrar" onClick={onClose}>
            <RemoveIcon />
          </button>
        </header>
        <p className="proyectos-create-note">Claude podrá leer y trabajar en esta carpeta en cada chat del proyecto.</p>
        <div className="proyectos-folder-browser">{listing ? <FolderBrowser listing={listing} onBrowse={(path) => void browse(path)} /> : <p className="proyectos-create-note">Cargando carpetas…</p>}</div>
        <footer>
          <span className="proyectos-folder-path">{listing?.display ?? ""}</span>
          <button type="button" className="proyectos-btn" onClick={onClose}>
            Cancelar
          </button>
          <button type="button" className="proyectos-btn is-primary" disabled={!listing} onClick={() => listing && onPick(listing.path)}>
            Agregar esta carpeta
          </button>
        </footer>
      </div>
    </dialog>
  );
};

// Subir archivos al proyecto: lo usa el detalle entero (soltar en cualquier parte) y el botón «Agregar» de la columna.
export const useProjectUpload = (projectId: string) => {
  const queryClient = useQueryClient();
  const [notice, setNotice] = useState("");
  const store = (data: ProjectContextData) => queryClient.setQueryData(contextQuery(projectId).queryKey, data);
  const upload = useMutation({
    mutationFn: async (files: File[]) => {
      let last: ProjectContextData | null = null;
      for (const file of files) {
        if (file.size > MAX_FILE_BYTES) throw new Error(`«${file.name}» pesa más de 15 MB`);
        last = await apiRequest<ProjectContextData>(`/proyectos/${projectId}/archivos`, { method: "POST", body: { name: file.name, data: await toBase64(file) } });
        store(last);
      }
      return last;
    },
    onSuccess: (_, files) => setNotice(files.length === 1 ? "Archivo agregado" : `${files.length} archivos agregados`),
  });
  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(""), 2400);
    return () => window.clearTimeout(timer);
  }, [notice]);
  return { upload, notice };
};
export type ProjectUpload = ReturnType<typeof useProjectUpload>;

export const ProjectContext = ({ projectId, uploader }: { projectId: string; uploader: ProjectUpload }) => {
  const queryClient = useQueryClient();
  const context = useQuery(contextQuery(projectId));
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [memoryDraft, setMemoryDraft] = useState<string | null>(null);
  const [isPickingFolder, setIsPickingFolder] = useState(false);
  const [viewing, setViewing] = useState<string | null>(null);
  const { upload, notice } = uploader;
  const store = (data: ProjectContextData) => queryClient.setQueryData(contextQuery(projectId).queryKey, data);
  const removeFile = useMutation({ mutationFn: (name: string) => apiRequest<ProjectContextData>(`/proyectos/${projectId}/archivos/${encodeURIComponent(name)}`, { method: "DELETE" }), onSuccess: store });
  const addFolder = useMutation({ mutationFn: (path: string) => apiRequest<ProjectContextData>(`/proyectos/${projectId}/carpetas`, { method: "POST", body: { path } }), onSuccess: store });
  const removeFolder = useMutation({ mutationFn: (path: string) => apiRequest<ProjectContextData>(`/proyectos/${projectId}/carpetas?path=${encodeURIComponent(path)}`, { method: "DELETE" }), onSuccess: store });
  const saveMemory = useMutation({
    mutationFn: (text: string) => apiRequest<ProjectContextData>(`/proyectos/${projectId}/memoria`, { method: "PUT", body: { text } }),
    onSuccess: (data) => {
      store(data);
      setMemoryDraft(null);
    },
  });

  const data = context.data;
  const memoryLines = data?.memory.split("\n").filter((line) => line.trim()).length ?? 0;
  const error = upload.error ?? removeFile.error ?? addFolder.error ?? removeFolder.error;

  return (
    <>
      <section className="proyectos-side-row">
        <div className="proyectos-side-head">
          <strong>Memoria</strong>
          {memoryDraft === null ? (
            <button type="button" className="proyectos-link" disabled={!data} onClick={() => setMemoryDraft(data?.memory ?? "")}>
              {data?.memory.trim() ? "Editar" : "Agregar"}
            </button>
          ) : null}
        </div>
        {memoryDraft === null ? (
          <p className="proyectos-side-text">{!data ? "Cargando…" : data.memory.trim() ? data.memory.trim() : "Lo que Claude debe recordar en todos los chats del proyecto. También lo va completando él."}</p>
        ) : (
          <div className="proyectos-edit">
            <textarea value={memoryDraft} onChange={(event) => setMemoryDraft(event.target.value)} rows={8} autoFocus placeholder={"- Prefiero respuestas cortas\n- El cliente se llama…"} aria-label="Memoria del proyecto" />
            {saveMemory.isError ? <p className="proyectos-error">{saveMemory.error.message}</p> : null}
            <div className="proyectos-edit-actions">
              <button type="button" className="proyectos-btn" onClick={() => setMemoryDraft(null)}>
                Cancelar
              </button>
              <button type="button" className="proyectos-btn is-primary" disabled={saveMemory.isPending} onClick={() => saveMemory.mutate(memoryDraft)}>
                {saveMemory.isPending ? "Guardando…" : "Guardar"}
              </button>
            </div>
          </div>
        )}
        {memoryDraft === null && memoryLines ? <p className="proyectos-side-count">{memoryLines === 1 ? "1 dato" : `${memoryLines} datos`}</p> : null}
      </section>

      <section className="proyectos-side-row">
        <div className="proyectos-side-head">
          <strong>Archivos</strong>
          <button type="button" className="proyectos-link" disabled={upload.isPending} onClick={() => fileInputRef.current?.click()}>
            {upload.isPending ? "Subiendo…" : "Agregar"}
          </button>
          <input
            ref={fileInputRef}
            type="file"
            multiple
            hidden
            onChange={(event) => {
              const files = [...(event.target.files ?? [])];
              event.target.value = "";
              if (files.length) upload.mutate(files);
            }}
          />
        </div>
        {data?.files.length ? (
          <ul className="proyectos-items">
            {data.files.map((file) => (
              <li key={file.name}>
                <FileIcon />
                <button type="button" className="proyectos-item-name" title={`Ver ${file.name}`} onClick={() => setViewing(file.name)}>
                  {file.name}
                </button>
                <em>{sizeEs(file.size)}</em>
                <button type="button" className="proyectos-item-remove" aria-label={`Quitar ${file.name}`} onClick={() => removeFile.mutate(file.name)}>
                  <RemoveIcon />
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="proyectos-side-text">{data ? "Documentos, notas o código que Claude lee en cada chat. Suéltalos en cualquier parte del proyecto." : "Cargando…"}</p>
        )}
      </section>

      <section className="proyectos-side-row">
        <div className="proyectos-side-head">
          <strong>Carpetas</strong>
          <button type="button" className="proyectos-link" onClick={() => setIsPickingFolder(true)}>
            Agregar
          </button>
        </div>
        {data?.folders.length ? (
          <ul className="proyectos-items">
            {data.folders.map((folder) => (
              <li key={folder.path} data-missing={!folder.exists || undefined}>
                <FolderIcon />
                <span title={folder.path}>{folder.display}</span>
                {folder.exists ? null : <em>No existe</em>}
                <button type="button" className="proyectos-item-remove" aria-label={`Quitar ${folder.display}`} onClick={() => removeFolder.mutate(folder.path)}>
                  <RemoveIcon />
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="proyectos-side-text">{data ? "Repos o carpetas en las que Claude puede leer y trabajar desde este proyecto." : "Cargando…"}</p>
        )}
      </section>

      {error ? <p className="proyectos-error">{error.message}</p> : null}
      {notice ? (
        <p className="proyectos-notice" role="status">
          {notice}
        </p>
      ) : null}
      {viewing !== null && data ? <ProjectContextModal projectId={projectId} files={data.files} initial={viewing} onClose={() => setViewing(null)} /> : null}
      {isPickingFolder ? (
        <FolderDialog
          onClose={() => setIsPickingFolder(false)}
          onPick={(path) => {
            setIsPickingFolder(false);
            addFolder.mutate(path);
          }}
        />
      ) : null}
    </>
  );
};
