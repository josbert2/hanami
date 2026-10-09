import { type RefObject, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useGoToView } from "@/hooks/use-go-to-view";
import { useIsSidebarNav } from "./sidebar-nav";

// Navegación → Barra lateral: Ajustes takes the sidebar's place (like T3 Code), so its menu gets a way back. The menu
// is generated markup (settings-markup.tsx), so the button goes in through a slot at its top.
export const SettingsBack = ({ settingsRef }: { settingsRef: RefObject<HTMLElement | null> }) => {
  const isSidebarNav = useIsSidebarNav();
  const goToView = useGoToView();
  const [slot, setSlot] = useState<HTMLElement | null>(null);

  useEffect(() => {
    const nav = settingsRef.current?.querySelector(".settings-nav");
    if (!isSidebarNav || !nav) return;
    const element = document.createElement("div");
    element.className = "settings-back-slot";
    nav.prepend(element);
    setSlot(element);
    return () => {
      element.remove();
      setSlot(null);
    };
  }, [isSidebarNav, settingsRef]);

  if (!slot) return null;
  return createPortal(
    <button type="button" className="settings-back" onClick={() => void goToView("workspaces")}>
      <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
        <path d="M15 18l-6-6 6-6" />
      </svg>
      Volver a los workspaces
    </button>,
    slot,
  );
};
