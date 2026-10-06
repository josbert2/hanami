import { useEffect } from "react";
import { useGoToView } from "@/hooks/use-go-to-view";
import {
  SURFACE_KEYS,
  TOGGLE_DEV_ACTION_ID,
  TOGGLE_DEV_DEFAULT_BINDING,
} from "./side-panel-constants";
import { useSidePanelStore } from "./side-panel-store";
import { bindingFor } from "./utils/binding-for";
import { bindingOfEvent } from "./utils/binding-of-event";
import { isTypingTarget } from "./utils/is-typing-target";

const surfaceForBinding = (binding: string) =>
  Object.entries(SURFACE_KEYS).find(
    ([key, surface]) => bindingFor(`surface:${surface}`, key.toUpperCase()) === binding,
  )?.[1];

// Mod+J opens or closes the pane (from any view). While it's open and you're not typing, each surface has its key
// and Escape goes back to the grid. Both follow the overrides from Ajustes → Atajos.
export const useSidePanelShortcuts = () => {
  const goToView = useGoToView();
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const binding = bindingOfEvent(event);
      if (!binding) return;
      const store = useSidePanelStore.getState();
      if (binding === bindingFor(TOGGLE_DEV_ACTION_ID, TOGGLE_DEV_DEFAULT_BINDING)) {
        event.preventDefault();
        if (document.body.dataset.view !== "workspaces") void goToView("workspaces");
        store.toggle();
        return;
      }
      if (
        !store.isOpen ||
        event.metaKey ||
        event.ctrlKey ||
        event.altKey ||
        isTypingTarget(event.target)
      )
        return;
      if (event.key === "Escape" && store.surface !== "menu") return store.setSurface("menu");
      const surface = surfaceForBinding(binding);
      if (!surface) return;
      event.preventDefault();
      store.setSurface(surface);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [goToView]);
};
