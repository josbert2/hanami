import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiError } from "@/api/client";
import { type ChangeEvent, useMemo, useRef, useState } from "react";
import { BinIcon, CopyIcon, EyeIcon, KeyIcon } from "@/components/dialogs/dialog-icons";
import { PASSWORD_MASK } from "@/components/dialogs/dialogs-constants";
import { notify } from "@/components/notify/notify";
import { useLiveEvent } from "@/live/use-live-event";
import { useNow } from "@/hooks/use-now";
import { relativeTime } from "@/utils/relative-time";
import { settingsWorkspacesQuery } from "../general/general-queries";
import { ALL_FILTER, DELETE_CONFIRM_MS, PERSONAL_FILTER } from "./vault-constants";
import { VaultForm } from "./vault-form";
import { deleteVaultEntry, importVaultCsv, revealVaultPassword, saveVaultDraft, vaultQuery, vaultSecurityQuery } from "./vault-queries";
import { VaultSecurityCard } from "./vault-security";
import { VaultUnlock } from "./vault-unlock";
import type { VaultDraft, VaultEntry } from "./vault-types";

export const copyText = (text: string, what: string) =>
  navigator.clipboard.writeText(text).then(
    () => notify({ kind: "info", title: `${what} copiado` }),
    () => notify({ kind: "error", title: `No pude copiar el ${what.toLowerCase()}` }),
  );

export const matches = (entry: VaultEntry, query: string, workspaceName: string) =>
  [entry.label, entry.siteName ?? "", entry.origin, entry.username, entry.notes, workspaceName].some((field) => field.toLowerCase().includes(query));

interface VaultRowProps {
  entry: VaultEntry;
  workspaceName: string;
  now: number;
  onEdit: () => void;
  onDeleted: () => void;
  onLocked: (failure: unknown) => void;
}

export const VaultRow = ({ entry, workspaceName, now, onEdit, onDeleted, onLocked }: VaultRowProps) => {
  const [shownPassword, setShownPassword] = useState<string | null>(null);
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false);
  const confirmTimer = useRef(0);
  const askDelete = () => {
    if (!isConfirmingDelete) {
      setIsConfirmingDelete(true);
      confirmTimer.current = window.setTimeout(() => setIsConfirmingDelete(false), DELETE_CONFIRM_MS);
      return;
    }
    window.clearTimeout(confirmTimer.current);
    void deleteVaultEntry(entry.id).then(onDeleted, (failure: Error) => notify({ kind: "error", title: "No pude borrarlo", body: failure.message }));
  };
  return (
    <div className="creds-row vault-row" data-vault={entry.id}>
      <span className={entry.icon ? "creds-key has-icon" : "creds-key"}>{entry.icon ? <img src={entry.icon} alt="" /> : <KeyIcon />}</span>
      <button type="button" className="creds-text vault-row-open" onClick={onEdit}>
        <b>
          {entry.label}
          {/* Only a project's login is "production"; for personal ones every real site would be. */}
          {entry.env === "prod" && entry.workspaceId ? <i className="creds-prod">Producción</i> : null}
        </b>
        <span>
          {entry.origin.replace(/^https?:\/\//, "") || "sin sitio"} · {entry.username}
        </span>
      </button>
      <code className="creds-pass" data-shown={shownPassword === null ? undefined : "1"}>
        {shownPassword ?? PASSWORD_MASK}
      </code>
      <span className="creds-who" title={`Editado ${relativeTime(entry.updatedAt, now)}`}>
        {workspaceName}
      </span>
      <span className="creds-acts">
        <button type="button" title="Copiar usuario" aria-label="Copiar usuario" onClick={() => void copyText(entry.username, "Usuario")}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="12" cy="8" r="4" />
            <path d="M4 21a8 8 0 0 1 16 0" />
          </svg>
        </button>
        <button type="button" title="Copiar contraseña" aria-label="Copiar contraseña" onClick={() => void revealVaultPassword(entry.id).then((password) => copyText(password, "Contraseña"), onLocked)}>
          <CopyIcon />
        </button>
        <button
          type="button"
          title={shownPassword === null ? "Ver" : "Ocultar"}
          aria-label={shownPassword === null ? "Ver contraseña" : "Ocultar contraseña"}
          onClick={() => (shownPassword === null ? void revealVaultPassword(entry.id).then(setShownPassword, (failure: unknown) => {
                onLocked(failure);
                setShownPassword(null);
              }) : setShownPassword(null))}
        >
          <EyeIcon />
        </button>
        <button type="button" className={isConfirmingDelete ? "is-confirming" : undefined} title={isConfirmingDelete ? "Toca otra vez para borrar" : "Borrar"} aria-label={isConfirmingDelete ? "Confirmar borrado" : "Borrar login"} onClick={askDelete}>
          {isConfirmingDelete ? "¿Borrar?" : <BinIcon />}
        </button>
      </span>
    </div>
  );
};

// Ajustes → Contraseñas: every saved login, the personal ones and each workspace's, encrypted on this PC. Search,
// copy, reveal, edit, generate and import what Bitwarden or Chrome export.
export const VaultSection = () => {
  const queryClient = useQueryClient();
  const security = useQuery(vaultSecurityQuery);
  const isLocked = security.data?.isLocked ?? false;
  const vault = useQuery({ ...vaultQuery, enabled: Boolean(security.data) && !isLocked });
  const workspaces = useQuery(settingsWorkspacesQuery);
  const now = useNow();
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState(ALL_FILTER);
  const [editing, setEditing] = useState<VaultEntry | "new" | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const reload = () => void queryClient.invalidateQueries({ queryKey: ["vault"] });
  // A request that finds the vault locked (the PIN timed out meanwhile) re-reads the lock, which shows the PIN form.
  const onLocked = (failure: unknown) => {
    if (failure instanceof ApiError && failure.status === 423) void queryClient.invalidateQueries({ queryKey: vaultSecurityQuery.queryKey });
  };
  useLiveEvent("vault", reload);
  useLiveEvent("credentials", reload);

  const workspaceList = useMemo(() => (workspaces.data ?? []).map((workspace) => ({ id: workspace.id, name: workspace.name })), [workspaces.data]);
  const nameOf = (workspaceId: string | null) => (workspaceId ? (workspaceList.find((workspace) => workspace.id === workspaceId)?.name ?? "Workspace") : "Personal");
  const entries = vault.data ?? [];
  const usedWorkspaceIds = [...new Set(entries.flatMap((entry) => (entry.workspaceId ? [entry.workspaceId] : [])))];
  const query = search.trim().toLowerCase();
  const shown = entries
    .filter((entry) => filter === ALL_FILTER || (filter === PERSONAL_FILTER ? entry.workspaceId === null : entry.workspaceId === filter))
    .filter((entry) => !query || matches(entry, query, nameOf(entry.workspaceId)))
    .sort((first, second) => first.label.localeCompare(second.label, "es"));

  const save = async (draft: VaultDraft) => {
    try {
      await saveVaultDraft(draft);
      setEditing(null);
      reload();
      notify({ kind: "info", title: draft.id ? "Login actualizado" : "Login guardado" });
      return null;
    } catch (failure) {
      return failure instanceof Error ? failure.message : String(failure);
    }
  };

  const importFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    try {
      const result = await importVaultCsv(await file.text());
      reload();
      notify({ kind: "info", title: "Importación lista", body: `${result.added} nuevos · ${result.updated} actualizados${result.skipped ? ` · ${result.skipped} sin usuario o contraseña` : ""}` });
    } catch (failure) {
      notify({ kind: "error", title: "No pude importar el archivo", body: failure instanceof Error ? failure.message : String(failure) });
    }
  };

  return (
    <div className="settings-card vault" id="settings-vault">
      <div className="vault-toolbar">
        <input className="settings-input vault-search" type="search" placeholder="Buscar por sitio, usuario o nombre" value={search} onChange={(event) => setSearch(event.target.value)} aria-label="Buscar contraseñas" />
        <select className="settings-input vault-filter" value={filter} onChange={(event) => setFilter(event.target.value)} aria-label="Filtrar por workspace">
          <option value={ALL_FILTER}>Todos</option>
          <option value={PERSONAL_FILTER}>Personales</option>
          {usedWorkspaceIds.map((workspaceId) => (
            <option key={workspaceId} value={workspaceId}>
              {nameOf(workspaceId)}
            </option>
          ))}
        </select>
        <button type="button" className="settings-button is-ghost" onClick={() => fileRef.current?.click()}>
          Importar CSV
        </button>
        <button type="button" className="settings-button" onClick={() => setEditing("new")}>
          Nuevo login
        </button>
        <input ref={fileRef} type="file" accept=".csv,text/csv" hidden onChange={(event) => void importFile(event)} />
      </div>
      {editing ? <VaultForm key={editing === "new" ? "new" : editing.id} entry={editing === "new" ? null : editing} workspaces={workspaceList} onSave={save} onCancel={() => setEditing(null)} /> : null}
      <div className="creds-list vault-list">
        {isLocked ? (
          <VaultUnlock onUnlocked={() => void queryClient.invalidateQueries({ queryKey: ["vault"] })} />
        ) : vault.isPending ? (
          <p className="creds-empty">Cargando…</p>
        ) : vault.isError && !(vault.error instanceof ApiError && vault.error.status === 423) ? (
          <p className="creds-empty">No pude leer la bóveda: {vault.error.message}</p>
        ) : shown.length ? (
          shown.map((entry) => <VaultRow key={entry.id} entry={entry} workspaceName={nameOf(entry.workspaceId)} now={now} onEdit={() => setEditing(entry)} onDeleted={reload} onLocked={onLocked} />)
        ) : (
          <div className="creds-row vault-row is-empty">
            <span className="creds-key">
              <KeyIcon />
            </span>
            <span className="creds-text">
              <b>{entries.length ? "Nada coincide con la búsqueda" : "Todavía no hay contraseñas"}</b>
              <span>{entries.length ? "Prueba con otro sitio o usuario" : "Importa el CSV de Bitwarden o Chrome, o agrega la primera"}</span>
            </span>
          </div>
        )}
      </div>
      <VaultSecurityCard />
      <p className="creds-note">Cifradas en esta PC con una clave que nunca sale de ella. Solo Workspaces puede leerlas; Claude no ve las de producción.</p>
    </div>
  );
};
