import { useEffect } from "react";
import { useAppearanceStore } from "@/components/settings/appearance/appearance-store";
import { bindingFor } from "@/components/side-panel/utils/binding-for";
import { bindingOfEvent } from "@/components/side-panel/utils/binding-of-event";

export const TOGGLE_SIDEBAR_ACTION_ID = "toggleSidebar";
export const TOGGLE_SIDEBAR_DEFAULT_BINDING = "Mod+B";

export type SidebarState = "hidden" | "mini" | "wide" | "shown";

// With session tabs on, the sidebar is the narrow Mochi strip ("mini") or the full list ("wide"); without tabs it's
// just shown or hidden.
export const sidebarStateOf = (values: { sidebarHidden?: unknown; sessionTabs?: unknown; sidebarMini?: unknown }): SidebarState => {
  if (values.sidebarHidden === "on") return "hidden";
  if (values.sessionTabs !== "on") return "shown";
  return values.sidebarMini === "off" ? "wide" : "mini";
};

// Hidden → shown; the Mochi strip opens into the full list and back; without tabs, shown → hidden.
export const toggleSidebar = () => {
  const { values, setAppearance } = useAppearanceStore.getState();
  const state = sidebarStateOf(values);
  if (state === "hidden") setAppearance({ sidebarHidden: "off" });
  else if (state === "mini") setAppearance({ sidebarMini: "off" });
  else if (state === "wide") setAppearance({ sidebarMini: "on" });
  else setAppearance({ sidebarHidden: "on" });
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
