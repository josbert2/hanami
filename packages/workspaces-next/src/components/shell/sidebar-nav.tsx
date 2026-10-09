import { SETTINGS_SECTION_STORAGE_KEY } from "@/constants";
import { Mochi } from "@/components/mochi/mochi";
import { usePaletteStore } from "@/components/palette/palette-store";
import { useAppearanceStore } from "@/components/settings/appearance/appearance-store";
import { SyncDot } from "@/components/sync-dot/sync-dot";
import { useCurrentView } from "@/hooks/use-current-view";
import { useGoToView } from "@/hooks/use-go-to-view";
import { savePref } from "@/utils/save-pref";
import type { View } from "@/views";
import { ProfileButton } from "./rail";
import { RAIL_ITEMS, RAIL_SETTINGS_ITEM } from "./rail-items";
import { NewWorkspaceSplit } from "./new-workspace-split";

// Ajustes → Interfaz → Navegación. "sidebar" (the default, like T3 Code): no rail; the workspaces are the navigation,
// four sections sit at the foot of the sidebar and every other one opens from Ctrl K ("Ir a …"). "rail": the icon rail.
export const useIsSidebarNav = () => useAppearanceStore((state) => state.values.navStyle !== "rail");

const ARCHIVE_SECTION = "archive";
const FOOT_VIEWS: View[] = ["summary", "board", "notes", "agents"];
const FOOT_ITEMS = FOOT_VIEWS.flatMap((view) => RAIL_ITEMS.filter((item) => item.view === view));

const SearchIcon = () => (
  <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
    <circle cx="11" cy="11" r="7" />
    <path d="m20 20-3.5-3.5" />
  </svg>
);

export const SidebarNavHead = () => {
  const goToView = useGoToView();
  const openPalette = usePaletteStore((state) => state.open);
  // Ajustes → Archivados, where the archived sessions are listed and restored.
  const openArchive = () => {
    savePref(SETTINGS_SECTION_STORAGE_KEY, ARCHIVE_SECTION);
    if (document.body.dataset.view === "settings") document.querySelector<HTMLElement>(`[data-settings-nav="${ARCHIVE_SECTION}"]`)?.click();
    else void goToView("settings");
  };
  return (
    <div className="nav-head">
      <div className="nav-head-row">
        <button type="button" className="nav-brand" data-tip="Efectos de Mochi" onClick={() => void goToView("mochi")}>
          <Mochi sizePx={24} resolutionPx={48} state="idle" />
          <span>Workspaces</span>
        </button>
        <button type="button" className="nav-head-action" aria-label="Archivados" data-tip="Sesiones archivadas" onClick={openArchive}>
          <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
            <rect x="3" y="4" width="18" height="5" rx="1.5" />
            <path d="M5 9v9a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V9M10 13h4" />
          </svg>
        </button>
        <NewWorkspaceSplit isCompact />
      </div>
      <button type="button" className="nav-search" aria-label="Buscar o ir a una sección" data-tip="Buscar o ir a… (Ctrl K)" onClick={openPalette}>
        <SearchIcon />
        <span>Buscar o ir a…</span>
        <kbd>Ctrl K</kbd>
      </button>
    </div>
  );
};

export const SidebarNavFoot = () => {
  const currentView = useCurrentView();
  const goToView = useGoToView();
  return (
    <div className="nav-foot">
      {FOOT_ITEMS.map((item) => (
        <button key={item.view} type="button" className="nav-foot-item" data-view={item.view} aria-current={item.view === currentView} aria-label={item.label} data-tip={item.title} onClick={() => void goToView(item.view)}>
          {item.icon}
        </button>
      ))}
      <span className="nav-foot-sep" aria-hidden="true" />
      <button type="button" className="nav-foot-item" data-view="settings" aria-current={currentView === "settings"} aria-label={RAIL_SETTINGS_ITEM.label} data-tip={RAIL_SETTINGS_ITEM.title} onClick={() => void goToView("settings")}>
        {RAIL_SETTINGS_ITEM.icon}
      </button>
      <span className="nav-foot-spacer" />
      <SyncDot />
      <ProfileButton />
    </div>
  );
};
