import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/api/client";
import { profilesQuery, syncStatusQuery, workspacesQuery } from "@/api/queries";
import type { Profile, ProfilesResponse, SyncStatus } from "@/api/types";
import { notify } from "@/components/notify/notify";
import { useOpenWorkspace } from "@/components/sidebar/use-open-workspace";
import { useCurrentWorkspaceId } from "@/hooks/use-current-workspace";
import { planLabel } from "@/utils/plan-label";
import { profileInitial } from "@/utils/profile-initial";

interface ProfileMenuProps {
  onClose: () => void;
}

const MAX_SHORTCUT_PROFILES = 9;

const ProfileRow = ({ profile, index, isActive, workspaceTotal, onPick }: { profile: Profile; index: number; isActive: boolean; workspaceTotal: number; onPick: () => void }) => {
  const count = Array.isArray(profile.workspaceIds) ? profile.workspaceIds.length : workspaceTotal;
  const who = profile.signedIn ? profile.signedIn.email : profile.account === "own" ? "Sin iniciar sesión" : "La cuenta de Claude Code";
  const plan = planLabel(profile.signedIn);
  return (
    <button type="button" className="profile-row" role="menuitemradio" aria-checked={isActive} onClick={onPick}>
      <span className="profile-avatar" style={{ "--profile": profile.color }}>
        {profileInitial(profile)}
      </span>
      <span className="profile-text">
        <b>
          {profile.name}
          {plan ? <i>{plan}</i> : null}
        </b>
        <small className={profile.account === "own" && !profile.signedIn ? "is-warn" : ""}>{who}</small>
        <small>
          {count} {count === 1 ? "workspace" : "workspaces"}
          {profile.account === "main" && profile.id !== "principal" ? " · misma cuenta" : ""}
        </small>
      </span>
      {isActive ? (
        <svg className="profile-check" viewBox="0 0 24 24">
          <path d="m5 12 5 5L20 7" />
        </svg>
      ) : index < MAX_SHORTCUT_PROFILES ? (
        <kbd>Alt {index + 1}</kbd>
      ) : null}
    </button>
  );
};

export const ProfileMenu = ({ onClose }: ProfileMenuProps) => {
  const queryClient = useQueryClient();
  const profiles = useQuery(profilesQuery);
  const workspaces = useQuery(workspacesQuery);
  const syncStatus = useQuery(syncStatusQuery);

  const workspaceId = useCurrentWorkspaceId();
  const openWorkspace = useOpenWorkspace();

  const switchProfile = useMutation({
    mutationFn: (id: string) => apiRequest<ProfilesResponse>("/profiles/active", { method: "POST", body: { id } }),
    onSuccess: (data) => {
      queryClient.setQueryData(profilesQuery.queryKey, data);
      const profile = data.profiles.find((candidate) => candidate.id === data.activeId);
      if (!profile) return;
      notify({ kind: "info", title: `Perfil: ${profile.name}`, body: profile.signedIn ? `Las corridas nuevas usan ${profile.signedIn.email}.` : profile.account === "own" ? "Este perfil todavía no inició sesión en Claude." : "Usa la cuenta de Claude Code." });
      // If the open workspace isn't part of this profile, open its first one.
      const shown = (workspaces.data ?? []).filter((workspace) => !profile.workspaceIds || profile.workspaceIds.includes(workspace.id));
      const first = shown[0];
      if (workspaceId && !shown.some((workspace) => workspace.id === workspaceId) && first) void openWorkspace(first.id);
    },
    onError: (error) => notify({ kind: "error", title: "No pude cambiar de perfil", body: error.message }),
  });
  const logout = useMutation({
    mutationFn: () => apiRequest<SyncStatus>("/sync/logout", { method: "POST" }),
    onSuccess: (status) => queryClient.setQueryData(syncStatusQuery.queryKey, status),
    onError: (error) => notify({ id: "sync-logout", kind: "error", title: "No se pudo cerrar la sesión", body: error.message }),
  });

  const pick = (id: string) => {
    onClose();
    if (id !== profiles.data?.activeId) switchProfile.mutate(id);
  };
  const signOut = () => {
    onClose();
    if (confirm("¿Cerrar sesión en esta PC? Lo pendiente se sube antes y tus archivos quedan como están.")) logout.mutate();
  };

  return (
    <div className="profile-menu" id="profile-menu" role="menu">
      <p className="profile-menu-head">Perfiles</p>
      {profiles.data?.profiles.map((profile, index) => (
        <ProfileRow key={profile.id} profile={profile} index={index} isActive={profile.id === profiles.data.activeId} workspaceTotal={workspaces.data?.length ?? 0} onPick={() => pick(profile.id)} />
      ))}
      <div className="profile-menu-sep" />
      <button type="button" className="profile-action" onClick={onClose}>
        <svg viewBox="0 0 24 24">
          <path d="M12 5v14M5 12h14" />
        </svg>
        Agregar perfil
      </button>
      <button type="button" className="profile-action" onClick={onClose}>
        <svg viewBox="0 0 24 24">
          <circle cx="12" cy="8" r="4" />
          <path d="M4 21a8 8 0 0 1 16 0" />
        </svg>
        Editar este perfil
      </button>
      <button type="button" className="profile-action" onClick={onClose}>
        <svg viewBox="0 0 24 24">
          <rect x="3" y="4" width="5" height="16" rx="1.5" />
          <rect x="10" y="4" width="5" height="11" rx="1.5" />
          <rect x="17" y="4" width="4" height="7" rx="1.5" />
        </svg>
        Workspaces por perfil
      </button>
      {syncStatus.data?.configured ? (
        <>
          <div className="profile-menu-sep" />
          <button type="button" className="profile-action profile-logout" onClick={signOut}>
            <svg viewBox="0 0 24 24">
              <path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 17l-5-5 5-5M5 12h11" />
            </svg>
            <span>
              Cerrar sesión<small>{syncStatus.data.email}</small>
            </span>
          </button>
        </>
      ) : null}
    </div>
  );
};
