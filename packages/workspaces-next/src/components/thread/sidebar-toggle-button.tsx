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
// (Lucide panel-left-open / panel-left-close: the chevron points where the sidebar will go), so the button itself stays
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
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <rect x="3" y="3" width="18" height="18" rx="2" />
        <path d="M9 3v18" />
        {isClosed ? <path d="m14 9 3 3-3 3" /> : <path d="m16 15-3-3 3-3" />}
      </svg>
    </button>
  );
};
