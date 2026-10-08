import { useAppearanceStore } from "@/components/settings/appearance/appearance-store";
import { sidebarStateOf, toggleSidebar } from "@/components/shell/use-sidebar-toggle";

const LABELS = {
  hidden: "Mostrar la barra lateral (Ctrl+B)",
  mini: "Expandir la barra lateral (Ctrl+B)",
  wide: "Achicar la barra lateral (Ctrl+B)",
  shown: "Ocultar la barra lateral (Ctrl+B)",
};

// First thing in the conversation header: opens or closes the workspaces sidebar (Ctrl+B).
export const SidebarToggleButton = () => {
  const sidebarState = useAppearanceStore((state) => sidebarStateOf(state.values));
  const isClosed = sidebarState === "hidden" || sidebarState === "mini";
  const label = LABELS[sidebarState];
  return (
    <button type="button" className="header-icon sidebar-toggle" id="toggle-sidebar" aria-pressed={!isClosed} aria-label={label} title={label} onClick={toggleSidebar}>
      <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
        <rect x="3" y="4" width="18" height="16" rx="3" />
        <path d="M9 4v16" />
        {isClosed ? <path d="m13 10 2 2-2 2" /> : <path d="m15 10-2 2 2 2" />}
      </svg>
    </button>
  );
};
