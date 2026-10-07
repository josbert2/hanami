import { useEffect } from "react";
import { bindingFor } from "@/components/side-panel/utils/binding-for";
import { bindingOfEvent } from "@/components/side-panel/utils/binding-of-event";
import { PALETTE_ACTION_ID, PALETTE_DEFAULT_BINDING } from "./palette-constants";
import { usePaletteStore } from "./palette-store";

// Ctrl+K (or what Ajustes → Atajos says) opens the palette from anywhere and closes it again.
export const usePaletteShortcut = () => {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const binding = bindingOfEvent(event);
      if (!binding || binding !== bindingFor(PALETTE_ACTION_ID, PALETTE_DEFAULT_BINDING)) return;
      event.preventDefault();
      usePaletteStore.getState().toggle();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);
};
