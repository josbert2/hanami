import { useQuery, useQueryClient } from "@tanstack/react-query";
import { type FormEvent, useMemo, useRef, useState } from "react";
import { BinIcon, CopyIcon, DownloadIcon, EyeIcon, FolderIcon } from "@/components/dialogs/dialog-icons";
import { notify } from "@/components/notify/notify";
import { useNow } from "@/hooks/use-now";
import { relativeTime } from "@/utils/relative-time";
import { settingsWorkspacesQuery } from "../general/general-queries";
import { DELETE_CONFIRM_MS, MIN_ENVS_PASSPHRASE_LENGTH } from "./vault-constants";
import { deleteEnv, envsQuery, forgetEnvsKey, restoreEnv, revealEnv, saveEnvFile, saveWorkspaceEnv, scanEnvs, setEnvsPassphrase } from "./envs-queries";
import type { EnvEntry, FoundEnv } from "./envs-types";

const FOUND_LABELS: Record<FoundEnv["state"], string> = { nuevo: "Sin guardar", igual: "Guardado", cambio: "Cambió desde que lo guardaste" };
const failureText = (failure: unknown) => (failure instanceof Error ? failure.message : String(failure));
const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;
const MAX_FILE_BYTES = 384 * 1024;
const isFileEntry = (entry: EnvEntry) => entry.kind === "archivo";
// The tile of each row: the file's extension (".env", ".env.local" and app.env are all "env").
const extensionOf = (entry: EnvEntry) => {
  const name = (entry.path.split("/").pop() ?? entry.path).toLowerCase();
  if (/^\.env(\.|$)/.test(name) || name.endsWith(".env")) return "env";
  const dot = name.lastIndexOf(".");
  return dot > 0 ? name.slice(dot + 1).slice(0, 4) : isFileEntry(entry) ? "file" : "env";
};
const sizeText = (bytes: number) => (bytes < 1024 ? `${bytes} B` : `${Math.round(bytes / 1024)} KB`);
// Text-ish keys (JSON, PEM, .p8, .txt) can be shown and copied; anything else only downloads.
const isTextFile = (entry: EnvEntry) => /^(text\/|application\/(json|x-pem-file|x-x509))/.test(entry.mime ?? "") || /\.(json|pem|p8|key|txt|crt|pub|plist|yml|yaml|xml)$/i.test(entry.path);
const decodeBase64 = (base64: string) => Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
const fileToBase64 = async (file: File) => {
  const bytes = new Uint8Array(await file.arrayBuffer());
  let binary = "";
  for (let start = 0; start < bytes.length; start += 0x8000) binary += String.fromCharCode(...bytes.subarray(start, start + 0x8000));
  return btoa(binary);
};

// First PC: pick the passphrase. Any other: type the same one, so the envs saved there open here.
const EnvsPassphrase = ({ isFirst, onDone }: { isFirst: boolean; onDone: () => void }) => {
  const [passphrase, setPassphrase] = useState("");
  const [repeat, setRepeat] = useState("");
  const [error, setError] = useState<string | null>(null);
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isFirst && passphrase !== repeat) return setError("Las dos frases no coinciden");
    void setEnvsPassphrase(passphrase).then(
      () => {
        setPassphrase("");
        setRepeat("");
        onDone();
      },
      (failure: unknown) => setError(failureText(failure)),
    );
  };
  return (
    <form className="envs-passphrase" onSubmit={submit}>
      <span className="envs-passphrase-text">
        <b>{isFirst ? "Elige una frase para tus envs" : "Escribe la frase de tus envs"}</b>
        <span>
          {error ??
            (isFirst
              ? "Con ella se cifran antes de salir de esta PC. Usa la misma en tus otras PCs para abrirlos allá. Si la olvidas, no hay cómo recuperarlos."
              : "Ya la elegiste en otra PC: con la misma se abren aquí los envs que guardaste allá.")}
        </span>
      </span>
      <input className="settings-input" type="password" autoComplete="new-password" placeholder="Frase" value={passphrase} onChange={(event) => setPassphrase(event.target.value)} aria-label="Frase de los envs" autoFocus />
      {isFirst ? <input className="settings-input" type="password" autoComplete="new-password" placeholder="Repítela" value={repeat} onChange={(event) => setRepeat(event.target.value)} aria-label="Repetir la frase" /> : null}
      <button type="submit" className="settings-button" disabled={passphrase.length < MIN_ENVS_PASSPHRASE_LENGTH}>
        {isFirst ? "Activar" : "Abrir"}
      </button>
    </form>
  );
};

interface EnvRowProps {
  entry: EnvEntry;
  workspaceName: string;
  now: number;
  onChanged: () => void;
}

const EnvRow = ({ entry, workspaceName, now, onChanged }: EnvRowProps) => {
  const [content, setContent] = useState<string | null>(null);
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false);
  const confirmTimer = useRef(0);
  const askDelete = () => {
    if (!isConfirmingDelete) {
      setIsConfirmingDelete(true);
      confirmTimer.current = window.setTimeout(() => setIsConfirmingDelete(false), DELETE_CONFIRM_MS);
      return;
    }
    window.clearTimeout(confirmTimer.current);
    void deleteEnv(entry.id).then(onChanged, (failure: unknown) => notify({ kind: "error", title: "No pude borrarlo", body: failureText(failure) }));
  };
  const isFile = isFileEntry(entry);
  // A file's content is its bytes in base64: shown and copied as text only when it is text.
  const reveal = () => revealEnv(entry.id).then((text) => (isFile ? new TextDecoder().decode(decodeBase64(text)) : text));
  const download = () =>
    void revealEnv(entry.id).then(
      (text) => {
        const link = document.createElement("a");
        link.href = URL.createObjectURL(new Blob([isFile ? decodeBase64(text) : text], { type: entry.mime ?? "text/plain" }));
        link.download = entry.path.split("/").pop() ?? entry.path;
        link.click();
        window.setTimeout(() => URL.revokeObjectURL(link.href), 1000);
      },
      (failure: unknown) => notify({ kind: "error", title: "No pude bajarlo", body: failureText(failure) }),
    );
  const copy = () =>
    void reveal()
      .then((text) => navigator.clipboard.writeText(text))
      .then(
        () => notify({ kind: "info", title: `${entry.path} copiado` }),
        (failure: unknown) => notify({ kind: "error", title: "No pude copiarlo", body: failureText(failure) }),
      );
  const restore = () =>
    void restoreEnv(entry.id).then(
      (result) =>
        notify({
          kind: "info",
          title: result.written ? `${result.path} quedó en ${workspaceName}` : `${result.path} ya estaba igual en ${workspaceName}`,
          body: result.backup ? `El que había lo dejé como ${result.backup}` : undefined,
        }),
      (failure: unknown) => notify({ kind: "error", title: "No pude ponerlo en esta PC", body: failureText(failure) }),
    );
  return (
    <div className="envs-item">
      <div className="creds-row vault-row envs-row">
        <span className="creds-key envs-key" data-family={extensionOf(entry)}>{extensionOf(entry)}</span>
        <span className="creds-text">
          <b>{entry.path}</b>
          <span>
            {isFile ? sizeText(entry.bytes) : plural(entry.variables, "variable", "variables")} · {relativeTime(entry.updatedAt, now)}
            {entry.device ? ` · desde ${entry.device}` : ""}
          </span>
        </span>
        <span className="creds-who">{workspaceName}</span>
        <span className="creds-acts">
          {entry.workspaceId ? (
            <button type="button" title="Ponerlo en la carpeta del workspace en esta PC" aria-label="Ponerlo en esta PC" onClick={restore}>
              <FolderIcon />
            </button>
          ) : null}
          {isFile ? (
            <button type="button" title="Descargar" aria-label="Descargar el archivo" onClick={download}>
              <DownloadIcon />
            </button>
          ) : null}
          {!isFile || isTextFile(entry) ? (
            <>
              <button type="button" title="Copiar" aria-label="Copiar el contenido" onClick={copy}>
                <CopyIcon />
              </button>
              <button
                type="button"
                title={content === null ? "Ver" : "Ocultar"}
                aria-label={content === null ? "Ver el contenido" : "Ocultar el contenido"}
                onClick={() => (content === null ? void reveal().then(setContent, (failure: unknown) => notify({ kind: "error", title: "No pude abrirlo", body: failureText(failure) })) : setContent(null))}
              >
                <EyeIcon />
              </button>
            </>
          ) : null}
          <button type="button" className={isConfirmingDelete ? "is-confirming" : undefined} title={isConfirmingDelete ? "Toca otra vez para borrar" : "Borrar"} aria-label={isConfirmingDelete ? "Confirmar borrado" : "Borrar env"} onClick={askDelete}>
            {isConfirmingDelete ? "¿Borrar?" : <BinIcon />}
          </button>
        </span>
      </div>
      {content !== null ? <pre className="envs-content">{content}</pre> : null}
    </div>
  );
};

// Ajustes → Contraseñas → Envs: each workspace's .env files, encrypted with your passphrase and shared with your other
// PCs through Lens Sync (which only sees ciphertext). Find them in a workspace folder, save, and put them back on another PC.
export const EnvsSection = () => {
  const queryClient = useQueryClient();
  const envs = useQuery(envsQuery);
  const workspaces = useQuery(settingsWorkspacesQuery);
  const now = useNow();
  const [workspaceId, setWorkspaceId] = useState("");
  const [found, setFound] = useState<FoundEnv[] | null>(null);
  const [isScanning, setIsScanning] = useState(false);
  const [fileWorkspaceId, setFileWorkspaceId] = useState("");
  const [isUploading, setIsUploading] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const reload = () => void queryClient.invalidateQueries({ queryKey: envsQuery.queryKey });

  const workspaceList = useMemo(() => (workspaces.data ?? []).map((workspace) => ({ id: workspace.id, name: workspace.name })), [workspaces.data]);
  const nameOf = (id: string | null) => (id ? (workspaceList.find((workspace) => workspace.id === id)?.name ?? "Workspace de otra PC") : "Sin workspace");
  const status = envs.data;

  const scan = (id: string) => {
    setWorkspaceId(id);
    setFound(null);
    if (!id) return;
    setIsScanning(true);
    void scanEnvs(id)
      .then(setFound, (failure: unknown) => {
        setFound([]);
        notify({ kind: "error", title: "No pude buscar en ese workspace", body: failureText(failure) });
      })
      .finally(() => setIsScanning(false));
  };
  const save = (file: FoundEnv) =>
    void saveWorkspaceEnv(workspaceId, file.path).then(
      () => {
        reload();
        scan(workspaceId);
        notify({ kind: "info", title: file.savedId ? `${file.path} actualizado` : `${file.path} guardado` });
      },
      (failure: unknown) => notify({ kind: "error", title: "No pude guardarlo", body: failureText(failure) }),
    );
  const forget = () => void forgetEnvsKey().then(reload);
  const upload = async (files: FileList | null) => {
    if (!files?.length) return;
    setIsUploading(true);
    for (const file of Array.from(files)) {
      try {
        if (file.size > MAX_FILE_BYTES) throw new Error(`Pesa más de ${MAX_FILE_BYTES / 1024} KB`);
        await saveEnvFile({ workspaceId: fileWorkspaceId || null, name: file.name, mime: file.type || "application/octet-stream", data: await fileToBase64(file) });
        notify({ kind: "info", title: `${file.name} guardado` });
      } catch (failure) {
        notify({ kind: "error", title: `No pude guardar ${file.name}`, body: failureText(failure) });
      }
    }
    setIsUploading(false);
    if (fileInput.current) fileInput.current.value = "";
    reload();
  };

  const byName = (first: EnvEntry, second: EnvEntry) => nameOf(first.workspaceId).localeCompare(nameOf(second.workspaceId), "es") || first.path.localeCompare(second.path);
  const savedFiles = (status?.envs ?? []).filter(isFileEntry).sort(byName);
  const saved = [...(status?.envs ?? []).filter((entry) => !isFileEntry(entry))].sort((first, second) => nameOf(first.workspaceId).localeCompare(nameOf(second.workspaceId), "es") || first.path.localeCompare(second.path));

  return (
    <div className="settings-card vault envs" id="settings-envs">
      <div className="envs-head">
        <h3>Envs</h3>
        <span>Los .env de tus workspaces, cifrados con tu frase y compartidos con tus otras PCs por el sync.</span>
      </div>
      {envs.isPending ? (
        <p className="creds-empty">Cargando…</p>
      ) : envs.isError ? (
        <p className="creds-empty">No pude leer los envs: {envs.error.message}</p>
      ) : !status?.isUnlocked ? (
        <EnvsPassphrase isFirst={!status?.hasPassphrase} onDone={reload} />
      ) : (
        <>
          <div className="vault-toolbar">
            <select className="settings-input vault-search" value={workspaceId} onChange={(event) => scan(event.target.value)} aria-label="Buscar .env en un workspace">
              <option value="">Buscar .env en un workspace…</option>
              {workspaceList.map((workspace) => (
                <option key={workspace.id} value={workspace.id}>
                  {workspace.name}
                </option>
              ))}
            </select>
            <button type="button" className="settings-button is-ghost" onClick={forget} title="Olvida la frase en esta PC; los envs siguen guardados">
              Olvidar frase aquí
            </button>
          </div>
          {workspaceId ? (
            <div className="envs-found">
              {isScanning ? (
                <p className="creds-empty">Buscando…</p>
              ) : found?.length ? (
                found.map((file) => (
                  <div key={file.path} className="envs-found-row" data-state={file.state}>
                    <code>{file.path}</code>
                    <span>{FOUND_LABELS[file.state]}</span>
                    {file.state === "igual" ? null : (
                      <button type="button" className="settings-button" onClick={() => save(file)}>
                        {file.savedId ? "Actualizar" : "Guardar"}
                      </button>
                    )}
                  </div>
                ))
              ) : found ? (
                <p className="creds-empty">No hay archivos .env en {nameOf(workspaceId)}</p>
              ) : null}
            </div>
          ) : null}
          <div className="creds-list vault-list">
            {saved.length ? (
              saved.map((entry) => <EnvRow key={entry.id} entry={entry} workspaceName={nameOf(entry.workspaceId)} now={now} onChanged={reload} />)
            ) : (
              <div className="creds-row vault-row is-empty">
                <span className="creds-key envs-key">.env</span>
                <span className="creds-text">
                  <b>Todavía no hay envs guardados</b>
                  <span>Elige un workspace arriba y guarda sus .env</span>
                </span>
              </div>
            )}
          </div>
          <div className="envs-head envs-files-head">
            <h3>Llaves y archivos</h3>
            <span>Claves de cuentas de servicio, google-services.json, .pem… Con la misma frase, y también en sync.josbert.dev/envs.</span>
          </div>
          <div className="vault-toolbar">
            <select className="settings-input vault-search" value={fileWorkspaceId} onChange={(event) => setFileWorkspaceId(event.target.value)} aria-label="Workspace del archivo">
              <option value="">Sin workspace</option>
              {workspaceList.map((workspace) => (
                <option key={workspace.id} value={workspace.id}>
                  {workspace.name}
                </option>
              ))}
            </select>
            <input ref={fileInput} type="file" multiple hidden onChange={(event) => void upload(event.target.files)} />
            <button type="button" className="settings-button" disabled={isUploading} onClick={() => fileInput.current?.click()}>
              {isUploading ? "Subiendo…" : "Subir archivo"}
            </button>
          </div>
          <div className="creds-list vault-list">
            {savedFiles.length ? (
              savedFiles.map((entry) => <EnvRow key={entry.id} entry={entry} workspaceName={nameOf(entry.workspaceId)} now={now} onChanged={reload} />)
            ) : (
              <div className="creds-row vault-row is-empty">
                <span className="creds-key envs-key">llave</span>
                <span className="creds-text">
                  <b>Todavía no hay llaves ni archivos</b>
                  <span>Elige su workspace (o ninguno) y súbelo: hasta {MAX_FILE_BYTES / 1024} KB cada uno</span>
                </span>
              </div>
            )}
          </div>
        </>
      )}
      <p className="creds-note">Se cifran en esta PC con tu frase antes de viajar: Lens Sync solo guarda texto cifrado. Aparecen en tus otras PCs cuando el sync está prendido.</p>
    </div>
  );
};
