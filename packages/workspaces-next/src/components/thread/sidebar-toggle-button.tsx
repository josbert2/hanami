import { useAppearanceStore } from "@/components/settings/appearance/appearance-store";
import { toggleSidebar } from "@/components/shell/use-sidebar-toggle";

// First thing in the conversation header: shows or hides the workspaces sidebar (Ctrl+B).
export const SidebarToggleButton = () => {
  const isHidden = useAppearanceStore((state) => state.values.sidebarHidden === "on");
  const label = isHidden ? "Mostrar la barra lateral (Ctrl+B)" : "Ocultar la barra lateral (Ctrl+B)";
  return (
    <button type="button" className="header-icon sidebar-toggle" id="toggle-sidebar" aria-pressed={!isHidden} aria-label={label} title={label} onClick={toggleSidebar}>
      <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
        <rect x="3" y="4" width="18" height="16" rx="3" />
        <path d="M9 4v16" />
        {isHidden ? <path d="m13 10 2 2-2 2" /> : <path d="m15 10-2 2 2 2" />}
      </svg>
    </button>
  );
};
