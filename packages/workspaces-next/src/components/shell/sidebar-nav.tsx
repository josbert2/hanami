import { NAV_FOOT_ICONS } from "./nav-foot-icons";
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
// five sections sit at the foot of the sidebar and every other one opens from Ctrl K ("Ir a …"). "rail": the icon rail.
export const useIsSidebarNav = () => useAppearanceStore((state) => state.values.navStyle !== "rail");

const ARCHIVE_SECTION = "archive";
// Mockups, Riser, Notas, Pestañas and Copiar live in Ajustes → Herramientas (and Ctrl K). Oficina, Director y Diseño,
// en el riel derecho, grupo Vistas (tool-rail-views.tsx).
const FOOT_VIEWS: View[] = ["summary", "board", "agents", "skills"];
// Las pestañas que guarda la extensión de Chrome, a un clic desde la cabecera.
const TABS_ITEM = RAIL_ITEMS.find((item) => item.view === "tabs");
const FOOT_ITEMS = FOOT_VIEWS.flatMap((view) => RAIL_ITEMS.filter((item) => item.view === view));

const SearchIcon = () => (
  <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
    <circle cx="11" cy="11" r="7" />
    <path d="m20 20-3.5-3.5" />
  </svg>
);

export const SidebarNavHead = () => {
  const goToView = useGoToView();
  const currentView = useCurrentView();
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
        <div className="nav-head-actions">
          <span className="nav-head-pill" aria-hidden="true" />
          <button type="button" className="nav-head-action" data-view="tabs" aria-current={currentView === "tabs"} aria-label="Pestañas guardadas" data-tip="Pestañas guardadas" onClick={() => void goToView("tabs")}>
            {TABS_ITEM?.icon}
          </button>
          <button type="button" className="nav-head-action" aria-label="Archivados" data-tip="Sesiones archivadas" onClick={openArchive}>
            {/* Iconsax "box", linear */}
            <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
              <path d="M3.17 7.44 12 12.55l8.77-5.08M12 21.61v-9.07" />
              <path d="M9.93 2.48 4.59 5.45C3.38 6.12 2.39 7.8 2.39 9.18v5.65c0 1.38.99 3.06 2.2 3.73l5.34 2.97c1.14.63 3.01.63 4.15 0l5.34-2.97c1.21-.67 2.2-2.35 2.2-3.73V9.18c0-1.38-.99-3.06-2.2-3.73l-5.34-2.97c-1.15-.64-3.01-.64-4.15 0Z" />
              <path d="M17 13.24V9.58L7.51 4.1" />
            </svg>
          </button>
          <span className="nav-head-actions-sep" aria-hidden="true" />
          <NewWorkspaceSplit isCompact />
        </div>
      </div>
      <button type="button" className="nav-search" aria-label="Buscar o ir a una sección" data-tip="Buscar o ir a… (Ctrl K)" onClick={openPalette} onPointerMove={(event) => event.currentTarget.style.setProperty("--glow-x", `${event.clientX - event.currentTarget.getBoundingClientRect().left}px`)}>
        <SearchIcon />
        <span>Buscar o ir a…</span>
        <span className="nav-search-keys">
          <kbd>Ctrl</kbd>
          <kbd>K</kbd>
        </span>
      </button>
    </div>
  );
};

export const SidebarNavFoot = () => {
  const currentView = useCurrentView();
  const goToView = useGoToView();
  return (
    <div className="nav-foot">
      {/* Two groups: the views, then the account (settings, sync, profile). The narrow bar shows each as its own card;
          the wide one lays them out as before (the groups don't box anything there). */}
      <div className="nav-foot-group is-tools">
        {FOOT_ITEMS.map((item) => (
          <button key={item.view} type="button" className="nav-foot-item" data-view={item.view} aria-current={item.view === currentView} aria-label={item.label} data-tip={item.title} onClick={() => void goToView(item.view)}>
            {NAV_FOOT_ICONS[item.view] ?? item.icon}
          </button>
        ))}
      </div>
      <span className="nav-foot-sep" aria-hidden="true" />
      <div className="nav-foot-group is-account">
        <button type="button" className="nav-foot-item" data-view="settings" aria-current={currentView === "settings"} aria-label={RAIL_SETTINGS_ITEM.label} data-tip={RAIL_SETTINGS_ITEM.title} onClick={() => void goToView("settings")}>
          {NAV_FOOT_ICONS.settings}
        </button>
        <span className="nav-foot-spacer" />
        {/* El punto de sincronización va sobre el avatar en la barra ancha; en la angosta la envoltura no existe
            (display: contents) y todo queda como estaba. */}
        <span className="nav-foot-profile">
          <SyncDot />
          <ProfileButton />
        </span>
      </div>
    </div>
  );
};
