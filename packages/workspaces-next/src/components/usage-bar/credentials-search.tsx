import { useQuery, useQueryClient } from "@tanstack/react-query";
import { KeySearch } from "kubai-icons-react";
import { useCallback, useMemo, useRef, useState } from "react";
import { ApiError } from "@/api/client";
import { KeyIcon } from "@/components/dialogs/dialog-icons";
import { useModal } from "@/components/dialogs/use-modal";
import { settingsWorkspacesQuery } from "@/components/settings/general/general-queries";
import { matches, VaultRow } from "@/components/settings/vault/vault-section";
import { vaultQuery, vaultSecurityQuery } from "@/components/settings/vault/vault-queries";
import { VaultUnlock } from "@/components/settings/vault/vault-unlock";
import { useCurrentWorkspaceId } from "@/hooks/use-current-workspace";
import { useNow } from "@/hooks/use-now";
import { useLiveEvent } from "@/live/use-live-event";
import "@/styles/credentials-search.css";
import "@/styles/vault.css";

// «Credenciales» in the usage bar, next to Nala: a modal to find any saved login (the vault: each workspace's and the
// personal ones) and copy its user or password without going to Ajustes → Contraseñas. The current workspace's go first.

const ICON_PX = 15;

const SearchModal = ({ isOpen, onClose, onEdit }: { isOpen: boolean; onClose: () => void; onEdit: () => void }) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const queryClient = useQueryClient();
  const security = useQuery({ ...vaultSecurityQuery, enabled: isOpen });
  const isLocked = security.data?.isLocked ?? false;
  const vault = useQuery({ ...vaultQuery, enabled: isOpen && Boolean(security.data) && !isLocked });
  const workspaces = useQuery({ ...settingsWorkspacesQuery, enabled: isOpen });
  const currentId = useCurrentWorkspaceId();
  const now = useNow();
  const [search, setSearch] = useState("");
  useModal(dialogRef, isOpen, onClose);
  const reload = () => void queryClient.invalidateQueries({ queryKey: ["vault"] });
  const onLocked = (failure: unknown) => {
    if (failure instanceof ApiError && failure.status === 423) void queryClient.invalidateQueries({ queryKey: vaultSecurityQuery.queryKey });
  };
  useLiveEvent("vault", reload);
  useLiveEvent("credentials", reload);

  const names = useMemo(() => new Map((workspaces.data ?? []).map((workspace) => [workspace.id, workspace.name])), [workspaces.data]);
  const nameOf = (workspaceId: string | null) => (workspaceId ? (names.get(workspaceId) ?? "Workspace") : "Personal");
  const query = search.trim().toLowerCase();
  const shown = (vault.data ?? [])
    .filter((entry) => !query || matches(entry, query, nameOf(entry.workspaceId)))
    .toSorted((first, second) => Number(second.workspaceId === currentId) - Number(first.workspaceId === currentId) || first.label.localeCompare(second.label, "es"));

  return (
    <dialog
      ref={dialogRef}
      className="creds-find"
      aria-label="Buscar una credencial"
      onClick={(event) => {
        if (event.target === dialogRef.current) onClose();
      }}
    >
      <div className="creds-find-q">
        <KeySearch size={18} />
        <input
          type="search"
          autoFocus
          value={search}
          placeholder="Busca por sitio, usuario o workspace"
          aria-label="Buscar una credencial"
          onChange={(event) => setSearch(event.target.value)}
        />
        <kbd>Esc</kbd>
      </div>
      <div className="creds-find-list creds-list vault-list">
        {isLocked ? (
          <VaultUnlock onUnlocked={reload} />
        ) : vault.isPending ? (
          <p className="creds-empty">Cargando…</p>
        ) : vault.isError && !(vault.error instanceof ApiError && vault.error.status === 423) ? (
          <p className="creds-empty">No pude leer la bóveda: {vault.error.message}</p>
        ) : shown.length ? (
          shown.map((entry) => <VaultRow key={entry.id} entry={entry} workspaceName={nameOf(entry.workspaceId)} now={now} onEdit={onEdit} onDeleted={reload} onLocked={onLocked} />)
        ) : (
          <div className="creds-row vault-row is-empty">
            <span className="creds-key">
              <KeyIcon />
            </span>
            <span className="creds-text">
              <b>{vault.data?.length ? "Nada coincide con la búsqueda" : "Todavía no hay contraseñas"}</b>
              <span>{vault.data?.length ? "Prueba con otro sitio, usuario o workspace" : "Agrégalas en Ajustes → Contraseñas"}</span>
            </span>
          </div>
        )}
      </div>
      <p className="creds-find-foot">
        {shown.length ? `${shown.length} ${shown.length === 1 ? "credencial" : "credenciales"} · ` : ""}Las del workspace actual van primero
      </p>
    </dialog>
  );
};

export const CredentialsSearchButton = ({ onEdit }: { onEdit: () => void }) => {
  const [isOpen, setIsOpen] = useState(false);
  const close = useCallback(() => setIsOpen(false), []);
  return (
    <>
      <button type="button" className="usage-strip-item is-creds" title="Buscar una credencial" onClick={() => setIsOpen(true)}>
        <KeySearch size={ICON_PX} trigger="parent" />
        Credenciales
      </button>
      {isOpen ? (
        <SearchModal
          isOpen
          onClose={close}
          onEdit={() => {
            close();
            onEdit();
          }}
        />
      ) : null}
    </>
  );
};
