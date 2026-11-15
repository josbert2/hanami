import { CLOSE_X_PATHS } from "@/components/icons/close-x";
import { useDialogsStore } from "@/components/dialogs/dialogs-store";
import { useQuery } from "@tanstack/react-query";
import { type DragEvent, useState } from "react";
import { profilesQuery } from "@/api/queries";
import type { Profile } from "@/api/types";
import { profileInitial } from "@/utils/profile-initial";
import { PRINCIPAL_PROFILE_ID } from "./general-constants";
import { settingsWorkspacesQuery } from "./general-queries";
import type { SettingsWorkspace } from "./general-types";
import { profileWorkspaces } from "@/utils/profile-workspaces";
import { useTransferWorkspace } from "./use-transfer-workspace";

interface DraggedCard {
  workspaceId: string;
  from: string;
}

const DragDots = () => (
  <svg className="pb-grip" viewBox="0 0 24 24">
    <circle cx="9" cy="6" r="1"></circle>
    <circle cx="15" cy="6" r="1"></circle>
    <circle cx="9" cy="12" r="1"></circle>
    <circle cx="15" cy="12" r="1"></circle>
    <circle cx="9" cy="18" r="1"></circle>
    <circle cx="15" cy="18" r="1"></circle>
  </svg>
);

const profileWho = (profile: Profile) => {
  if (profile.signedIn) return profile.signedIn.email;
  if (profile.account === "own") return "sin sesión";
  return profile.id === PRINCIPAL_PROFILE_ID ? "ve todos" : "misma cuenta";
};

// Workspaces por perfil: one column per profile; dragging a card moves it, Alt+drag shares it. Principal sees them all,
// so its column is only a source (dropping there takes the workspace out of the profile it came from).
export const ProfileBoard = () => {
  const profiles = useQuery(profilesQuery);
  const workspaces = useQuery(settingsWorkspacesQuery);
  const transfer = useTransferWorkspace();
  const [dragged, setDragged] = useState<DraggedCard | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [overColumn, setOverColumn] = useState<string | null>(null);
  const list = profiles.data?.profiles ?? [];
  const allWorkspaces = workspaces.data ?? [];

  const endDrag = () => {
    setDragged(null);
    setDraggingId(null);
    setOverColumn(null);
  };
  const onDragOver = (event: DragEvent, profileId: string) => {
    if (!dragged) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = event.altKey ? "copy" : "move";
    setOverColumn(profileId !== dragged.from ? profileId : null);
  };
  const onDrop = (event: DragEvent, profileId: string) => {
    if (!dragged) return;
    event.preventDefault();
    setOverColumn(null);
    void transfer({ ...dragged, to: profileId, share: event.altKey });
  };

  const card = (workspace: SettingsWorkspace, profileId: string) => (
    <div
      key={workspace.id}
      className={`pb-card${draggingId === `${profileId}:${workspace.id}` ? " is-dragging" : ""}`}
      draggable="true"
      data-pb-ws={workspace.id}
      data-pb-from={profileId}
      onDragStart={(event) => {
        setDragged({ workspaceId: workspace.id, from: profileId });
        event.dataTransfer.effectAllowed = "copyMove";
        event.dataTransfer.setData("text/plain", workspace.id);
        requestAnimationFrame(() => setDraggingId(`${profileId}:${workspace.id}`));
      }}
      onDragEnd={endDrag}
    >
      <DragDots />
      <i style={{ background: `color-mix(in srgb, ${workspace.color} 22%, #262626)`, color: workspace.color }}>{workspace.name[0]?.toUpperCase() ?? "?"}</i>
      <span>{workspace.name}</span>
      {profileId === PRINCIPAL_PROFILE_ID ? null : (
        <button
          type="button"
          className="pb-remove"
          data-pb-remove={workspace.id}
          data-pb-from={profileId}
          aria-label={`Quitar ${workspace.name} de este perfil`}
          title="Quitar de este perfil"
          onClick={() => void transfer({ workspaceId: workspace.id, from: profileId, to: PRINCIPAL_PROFILE_ID, share: false })}
        >
          <svg fill="none" viewBox="0 0 14 14">
            {CLOSE_X_PATHS}
          </svg>
        </button>
      )}
    </div>
  );

  return (
    <div className="profile-board" id="profile-board">
      {list.map((profile) => {
        const isPrincipal = profile.id === PRINCIPAL_PROFILE_ID;
        const members = profileWorkspaces(profile, list, allWorkspaces);
        return (
          <div key={profile.id} className={`pb-col${overColumn === profile.id ? " is-over" : ""}`} data-pb-col={profile.id} onDragOver={(event) => onDragOver(event, profile.id)} onDrop={(event) => onDrop(event, profile.id)}>
            <div className="pb-head">
              <span className="profile-avatar" style={{ "--profile": profile.color }}>
                {profileInitial(profile)}
              </span>
              <b>{profile.name}</b>
              <small>
                {profileWho(profile)}
                {isPrincipal ? "" : ` · ${members.length}`}
              </small>
            </div>
            {isPrincipal ? <p className="pb-note">Principal ve los workspaces que no son de otro perfil. Arrastra uno a un perfil para dárselo.</p> : null}
            {members.length ? members.map((workspace) => card(workspace, profile.id)) : <p className="pb-note">Arrastra un workspace acá.</p>}
          </div>
        );
      })}
      {list.length === 1 ? (
        <button type="button" className="pb-col pb-add" data-profile-new="" onClick={() => useDialogsStore.getState().openProfileEditor(null)}>
          <svg viewBox="0 0 24 24">
            <path d="M12 5v14M5 12h14"></path>
          </svg>
          <b>Agregar perfil</b>
          <small>Para repartir tus workspaces entre cuentas</small>
        </button>
      ) : null}
    </div>
  );
};
