import { useEffect } from "react";
import { useAppearanceStore } from "@/components/settings/appearance/appearance-store";
import { bindingFor } from "@/components/side-panel/utils/binding-for";
import { bindingOfEvent } from "@/components/side-panel/utils/binding-of-event";

const TOGGLE_SIDEBAR_ACTION_ID = "toggleSidebar";
const TOGGLE_SIDEBAR_DEFAULT_BINDING = "Mod+B";

export const toggleSidebar = () => {
  const { values, setAppearance } = useAppearanceStore.getState();
  setAppearance({ sidebarHidden: values.sidebarHidden === "on" ? "off" : "on" });
};

// Ctrl+B (or what Ajustes → Atajos says): hides or shows the workspaces sidebar. Typing in a field is left alone.
export const useSidebarToggleShortcut = () => {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const binding = bindingOfEvent(event);
      if (!binding || binding !== bindingFor(TOGGLE_SIDEBAR_ACTION_ID, TOGGLE_SIDEBAR_DEFAULT_BINDING)) return;
      const target = event.target as HTMLElement | null;
      if (target?.closest("textarea, input, [contenteditable='true']")) return;
      event.preventDefault();
      toggleSidebar();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);
};
