import { useQuery, useQueryClient } from "@tanstack/react-query";
import { type FormEvent, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { profilesQuery, workspacesQuery } from "@/api/queries";
import type { Profile } from "@/api/types";
import { notify } from "@/components/notify/notify";
import { PRINCIPAL_PROFILE_ID } from "@/components/settings/general/general-constants";
import { errorMessage } from "@/components/side-panel/utils/error-message";
import { sendJson } from "@/components/sidebar/sidebar-api";
import { ProfileFace } from "@/components/shell/profile-face";
import { escapeHtml } from "@/components/thread/utils/escape-html";
import { NEW_PROFILE_COLORS, PROFILE_NAME_MAX_LENGTH, PROFILE_SWATCH_COLORS } from "./dialogs-constants";
import { useDialogsStore } from "./dialogs-store";
import { useModal } from "./use-modal";

type ProfileAccountChoice = "main" | "own" | "new";

const PHOTO_SIZE_PX = 256;
const PHOTO_QUALITY = 0.88;

interface ProfileDraft {
  name: string;
  color: string;
  account: ProfileAccountChoice;
  workspaceIds: string[] | null;
}

interface ProfileFormProps {
  profileId: string | null;
  onClose: () => void;
}

const AccountOfProfile = ({ profile, isOwn }: { profile: Profile | undefined; isOwn: boolean }) => {
  const queryClient = useQueryClient();
  if (!isOwn) {
    return (
      <div className="profile-account">
        <b>La misma de Principal</b>
        <small>Comparten límites de uso.</small>
      </div>
    );
  }
  if (profile?.signedIn) {
    return (
      <div className="profile-account">
        <b>{profile.signedIn.email}</b>
        <small>{profile.signedIn.organization || ""}</small>
      </div>
    );
  }
  const copyCommand = async () => {
    await navigator.clipboard?.writeText(profile?.loginCommand ?? "").catch(() => {});
    notify({ kind: "info", title: "Comando copiado", body: "Pégalo en tu terminal y entra con /login." });
  };
  const recheck = async () => {
    const fresh = await queryClient.fetchQuery({ ...profilesQuery, staleTime: 0 }).catch(() => null);
    if (!fresh?.profiles.find((candidate) => candidate.id === profile?.id)?.signedIn) notify({ kind: "info", title: "Todavía no veo la sesión", body: "Termina el /login en la terminal y vuelve a probar." });
  };
  return (
    <div className="profile-account">
      <b>Todavía sin iniciar sesión</b>
      <small>Corre esto en tu terminal y entra con la otra cuenta (/login):</small>
      <code>{profile?.loginCommand ?? ""}</code>
      <div className="profile-account-actions">
        <button type="button" className="profile-mini" data-profile-copy="" onClick={() => void copyCommand()}>
          Copiar comando
        </button>
        <button type="button" className="profile-mini" data-profile-recheck="" onClick={() => void recheck()}>
          Ya inicié sesión
        </button>
      </div>
    </div>
  );
};

// The editor: name, color, account (only when creating), its workspaces, and the login steps for another account.
const ProfileForm = ({ profileId, onClose }: ProfileFormProps) => {
  const queryClient = useQueryClient();
  const openProfileEditor = useDialogsStore((store) => store.openProfileEditor);
  const profiles = useQuery(profilesQuery);
  const workspaces = useQuery(workspacesQuery);
  const list = profiles.data?.profiles ?? [];
  const current = list.find((profile) => profile.id === profileId);
  const isEditing = profileId !== null;
  const isPrincipal = profileId === PRINCIPAL_PROFILE_ID;
  const [draft, setDraft] = useState<ProfileDraft>(() => ({
    name: current?.name ?? "",
    color: current?.color ?? NEW_PROFILE_COLORS[list.length % NEW_PROFILE_COLORS.length] ?? PROFILE_SWATCH_COLORS[0] ?? "",
    account: current?.account ?? "main",
    workspaceIds: current ? (Array.isArray(current.workspaceIds) ? [...current.workspaceIds] : null) : [],
  }));

  const reloadProfiles = () => queryClient.invalidateQueries({ queryKey: profilesQuery.queryKey });

  const toggleWorkspace = (workspaceId: string) =>
    setDraft((previous) => {
      const selected = previous.workspaceIds ?? [];
      return { ...previous, workspaceIds: selected.includes(workspaceId) ? selected.filter((id) => id !== workspaceId) : [...selected, workspaceId] };
    });

  const deleteProfile = async () => {
    if (!profileId) return;
    await sendJson(`/profiles/${profileId}`, "DELETE").catch(() => {});
    onClose();
    await reloadProfiles();
  };

  // The photo is cut to a centered square and shrunk before it's saved, so the avatar stays light.
  const choosePhoto = async (file: File | undefined) => {
    if (!file || !profileId) return;
    try {
      const bitmap = await createImageBitmap(file);
      const side = Math.min(bitmap.width, bitmap.height);
      const canvas = document.createElement("canvas");
      canvas.width = PHOTO_SIZE_PX;
      canvas.height = PHOTO_SIZE_PX;
      canvas.getContext("2d")?.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, PHOTO_SIZE_PX, PHOTO_SIZE_PX);
      await sendJson(`/profiles/${profileId}/photo`, "PUT", { dataUrl: canvas.toDataURL("image/jpeg", PHOTO_QUALITY) });
      await reloadProfiles();
    } catch (error) {
      notify({ kind: "error", title: "No pude poner la foto", body: escapeHtml(errorMessage(error)) });
    }
  };
  const removePhoto = async () => {
    if (!profileId) return;
    await sendJson(`/profiles/${profileId}/photo`, "DELETE").catch(() => {});
    await reloadProfiles();
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const name = draft.name.trim();
    if (!name) return;
    const body = { name, color: draft.color, ...(isPrincipal ? {} : { workspaceIds: draft.workspaceIds ?? [] }) };
    const saved = await (isEditing ? sendJson<Profile>(`/profiles/${profileId}`, "PATCH", body) : sendJson<Profile>("/profiles", "POST", { ...body, account: draft.account })).catch((error: unknown) => {
      notify({ kind: "error", title: "No pude guardar el perfil", body: escapeHtml(errorMessage(error)) });
      return null;
    });
    if (!saved) return;
    await reloadProfiles();
    if (!isEditing && saved.account === "own") return openProfileEditor(saved.id);
    onClose();
  };

  const allWorkspaces = workspaces.data ?? [];
  return (
    <form method="dialog" className="profile-form" onSubmit={(event) => void submit(event)}>
      <header className="profile-form-head">
        <span className="profile-avatar is-big" style={{ "--profile": draft.color }}>
          {current?.photo ? <ProfileFace profile={current} /> : (draft.name || "?")[0]?.toUpperCase()}
        </span>
        <div>
          <h2>{isEditing ? "Editar perfil" : "Nuevo perfil"}</h2>
          <p>Una cuenta de Claude, sus workspaces y su color.</p>
        </div>
      </header>
      <label className="profile-field">
        <span>Nombre</span>
        <input name="name" maxLength={PROFILE_NAME_MAX_LENGTH} required value={draft.name} placeholder="Por ejemplo: Personal" onChange={(event) => setDraft({ ...draft, name: event.target.value })} />
      </label>
      <div className="profile-field">
        <span>Color</span>
        <div className="profile-swatches">
          {PROFILE_SWATCH_COLORS.map((color) => (
            <button key={color} type="button" className="profile-swatch" data-profile-color={color} style={{ "--profile": color }} aria-pressed={draft.color === color} aria-label={`Color ${color}`} onClick={() => setDraft({ ...draft, color })}></button>
          ))}
        </div>
      </div>
      {isEditing && current ? (
        <div className="profile-field">
          <span>Foto</span>
          <div className="profile-photo-actions">
            <label className="settings-button">
              {current.photo ? "Cambiar foto" : "Elegir foto"}
              <input type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(event) => void choosePhoto(event.target.files?.[0])} />
            </label>
            {current.photo ? (
              <button type="button" className="settings-button" onClick={() => void removePhoto()}>
                Quitar
              </button>
            ) : null}
          </div>
        </div>
      ) : null}
      {isPrincipal ? null : (
        <div className="profile-field">
          <span>Cuenta de Claude</span>
          {isEditing ? (
            <AccountOfProfile profile={current} isOwn={draft.account === "own"} />
          ) : (
            <div className="profile-options">
              <button type="button" className="profile-option" data-profile-account="main" aria-pressed={draft.account === "main"} onClick={() => setDraft({ ...draft, account: "main" })}>
                <b>La misma de Principal</b>
                <small>Comparten límites de uso</small>
              </button>
              <button type="button" className="profile-option" data-profile-account="new" aria-pressed={draft.account === "new"} onClick={() => setDraft({ ...draft, account: "new" })}>
                <b>Otra cuenta</b>
                <small>Su propio login y su propio plan</small>
              </button>
            </div>
          )}
        </div>
      )}
      {isPrincipal ? (
        <p className="profile-hint">Principal ve los workspaces que no son de otro perfil y usa la cuenta de Claude Code.</p>
      ) : (
        <div className="profile-field">
          <span>Workspaces de este perfil</span>
          <div className="profile-workspaces">
            {allWorkspaces.length ? (
              allWorkspaces.map((workspace) => (
                <button key={workspace.id} type="button" className="profile-ws" data-profile-ws={workspace.id} aria-pressed={draft.workspaceIds?.includes(workspace.id) ?? false} onClick={() => toggleWorkspace(workspace.id)}>
                  <i style={{ background: `color-mix(in srgb, ${workspace.color} 22%, #262626)`, color: workspace.color }}>{workspace.name[0]?.toUpperCase() ?? "?"}</i>
                  {workspace.name}
                </button>
              ))
            ) : (
              <small className="profile-hint">Todavía no tienes workspaces.</small>
            )}
          </div>
        </div>
      )}
      <footer className="profile-form-foot">
        {isEditing && !isPrincipal ? (
          <button type="button" className="profile-delete" data-profile-delete="" onClick={() => void deleteProfile()}>
            Borrar perfil
          </button>
        ) : null}
        <span className="spacer"></span>
        <button type="button" className="profile-cancel" data-profile-cancel="" onClick={onClose}>
          Cancelar
        </button>
        <button type="submit" className="profile-save">
          {isEditing ? "Guardar" : "Crear perfil"}
        </button>
      </footer>
    </form>
  );
};

export const ProfileDialog = () => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const isOpen = useDialogsStore((store) => store.isProfileEditorOpen);
  const profileId = useDialogsStore((store) => store.profileEditorId);
  const close = useDialogsStore((store) => store.closeProfileEditor);
  useModal(dialogRef, isOpen, close);
  return createPortal(
    <dialog className="modal profile-dialog" id="profile-dialog" aria-label="Perfil" ref={dialogRef}>
      {isOpen ? <ProfileForm key={profileId ?? "new"} profileId={profileId} onClose={close} /> : null}
    </dialog>,
    document.body,
  );
};
