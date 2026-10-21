import { useEffect } from "react";
import { bindingFor } from "@/components/side-panel/utils/binding-for";
import { bindingOfEvent } from "@/components/side-panel/utils/binding-of-event";
import { toggleLiteMode } from "./utils/toggle-lite-mode";

export const LITE_ACTION_ID = "lite";
export const LITE_DEFAULT_BINDING = "Alt+L";

// Alt+L (or what Ajustes → Atajos says): Modo lite on or off from anywhere.
export const useLiteShortcut = () => {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const binding = bindingOfEvent(event);
      if (!binding || binding !== bindingFor(LITE_ACTION_ID, LITE_DEFAULT_BINDING)) return;
      event.preventDefault();
      toggleLiteMode();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);
};
