import { useAppearanceStore } from "@/components/settings/appearance/appearance-store";
import { sidebarStateOf, TOGGLE_SIDEBAR_ACTION_ID, TOGGLE_SIDEBAR_DEFAULT_BINDING, toggleSidebar } from "@/components/shell/use-sidebar-toggle";
import { bindingLabel } from "@/components/side-panel/utils/binding-label";

const LABELS = {
  hidden: "Mostrar la barra lateral",
  mini: "Expandir la barra lateral",
  wide: "Achicar la barra lateral",
  shown: "Ocultar la barra lateral",
};

// First thing in the conversation header: opens or closes the workspaces sidebar (Ctrl+B). The icon carries the state
// (Iconsax sidebar-left, outline-rounded: the chevron points where the sidebar will go), so the button itself stays
// a ghost and never sits "pressed".
export const SidebarToggleButton = () => {
  const sidebarState = useAppearanceStore((state) => sidebarStateOf(state.values));
  const isClosed = sidebarState === "hidden" || sidebarState === "mini";
  const label = LABELS[sidebarState];
  const shortcut = bindingLabel(TOGGLE_SIDEBAR_ACTION_ID, TOGGLE_SIDEBAR_DEFAULT_BINDING);
  return (
    <button
      type="button"
      className="header-icon sidebar-toggle"
      id="toggle-sidebar"
      aria-pressed={!isClosed}
      aria-label={label}
      aria-keyshortcuts={shortcut.replace("Ctrl", "Control").replace("⌘", "Meta")}
      data-tip={`${label} · ${shortcut}`}
      onClick={toggleSidebar}
    >
      {/* Mismo trazo que el ícono del panel de la derecha (el de iconsax venía relleno y se veía pixelado a 1 px).
          La flecha apunta a la izquierda para cerrar; cerrada la barra, apunta a la derecha para abrir. */}
      <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
        <rect x="3" y="4" width="18" height="16" rx="3" />
        <path d="M9 4v16" />
        <path d={isClosed ? "m13.5 10 2 2-2 2" : "m15.5 10-2 2 2 2"} />
      </svg>
    </button>
  );
};
