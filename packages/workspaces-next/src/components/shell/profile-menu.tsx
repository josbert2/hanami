import { SETTINGS_SECTION_STORAGE_KEY } from "@/constants";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/api/client";
import { profilesQuery, syncStatusQuery, workspacesQuery } from "@/api/queries";
import type { Profile, SyncStatus } from "@/api/types";
import { notify } from "@/components/notify/notify";
import { useDialogsStore } from "@/components/dialogs/dialogs-store";
import { useGoToView } from "@/hooks/use-go-to-view";
import { savePref } from "@/utils/save-pref";
import { planLabel } from "@/utils/plan-label";
import { ProfileFace } from "./profile-face";
import { profileWorkspaces } from "@/utils/profile-workspaces";
import { useSwitchProfile } from "./use-switch-profile";

interface ProfileMenuProps {
  onClose: () => void;
}

const MAX_SHORTCUT_PROFILES = 9;

const ProfileRow = ({ profile, index, isActive, count, onPick }: { profile: Profile; index: number; isActive: boolean; count: number; onPick: () => void }) => {
  const who = profile.signedIn ? profile.signedIn.email : profile.account === "own" ? "Sin iniciar sesión" : "La cuenta de Claude Code";
  const plan = planLabel(profile.signedIn);
  return (
    <button type="button" className="profile-row" role="menuitemradio" aria-checked={isActive} data-profile-pick={profile.id} onClick={onPick}>
      <span className="profile-avatar" style={{ "--profile": profile.color }}>
        <ProfileFace profile={profile} />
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
  const switchProfile = useSwitchProfile();
  const goToView = useGoToView();
  const openProfileEditor = useDialogsStore((store) => store.openProfileEditor);

  const logout = useMutation({
    mutationFn: () => apiRequest<SyncStatus>("/sync/logout", { method: "POST" }),
    onSuccess: (status) => queryClient.setQueryData(syncStatusQuery.queryKey, status),
    onError: (error) => notify({ id: "sync-logout", kind: "error", title: "No se pudo cerrar la sesión", body: error.message }),
  });

  const pick = (id: string) => {
    onClose();
    switchProfile(id);
  };
  const editProfile = (profileId: string | null) => {
    onClose();
    openProfileEditor(profileId);
  };
  const openSettings = () => {
    onClose();
    void goToView("settings");
  };
  const showProfileBoard = () => {
    onClose();
    savePref(SETTINGS_SECTION_STORAGE_KEY, "general");
    void goToView("settings").then(() =>
      requestAnimationFrame(() => {
        document.querySelector<HTMLElement>('[data-settings-nav="general"]')?.click();
        requestAnimationFrame(() => document.getElementById("profile-board-section")?.scrollIntoView({ block: "start", behavior: "smooth" }));
      }),
    );
  };
  const signOut = () => {
    onClose();
    if (confirm("¿Cerrar sesión en esta PC? Lo pendiente se sube antes y tus archivos quedan como están.")) logout.mutate();
  };

  return (
    <div className="profile-menu" id="profile-menu" role="menu">
      {/* Settings live here too: the narrow bar hides its gear and leaves the avatar as the way in. */}
      <button type="button" className="profile-action" data-profile-settings="" onClick={openSettings}>
        <svg viewBox="0 0 24 24">
          <circle cx="12" cy="12" r="3" />
          <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z" />
        </svg>
        Ajustes
      </button>
      <div className="profile-menu-sep" />
      <p className="profile-menu-head">Perfiles</p>
      {profiles.data?.profiles.map((profile, index) => (
        <ProfileRow key={profile.id} profile={profile} index={index} isActive={profile.id === profiles.data.activeId} count={profileWorkspaces(profile, profiles.data.profiles, workspaces.data ?? []).length} onPick={() => pick(profile.id)} />
      ))}
      <div className="profile-menu-sep" />
      <button type="button" className="profile-action" data-profile-new="" onClick={() => editProfile(null)}>
        <svg viewBox="0 0 24 24">
          <path d="M12 5v14M5 12h14" />
        </svg>
        Agregar perfil
      </button>
      <button type="button" className="profile-action" data-profile-edit={profiles.data?.activeId} onClick={() => editProfile(profiles.data?.activeId ?? null)}>
        <svg viewBox="0 0 24 24">
          <circle cx="12" cy="8" r="4" />
          <path d="M4 21a8 8 0 0 1 16 0" />
        </svg>
        Editar este perfil
      </button>
      <button type="button" className="profile-action" data-profile-board="" onClick={showProfileBoard}>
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
