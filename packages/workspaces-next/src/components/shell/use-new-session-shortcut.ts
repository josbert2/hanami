import { useEffect } from "react";
import { bindingFor } from "@/components/side-panel/utils/binding-for";
import { bindingOfEvent } from "@/components/side-panel/utils/binding-of-event";
import { useOpenNewSession } from "./use-open-new-session";

export const NEW_SESSION_ACTION_ID = "newSession";
export const NEW_SESSION_DEFAULT_BINDING = "Mod+Shift+O";

// Ctrl+Shift+O (or what Ajustes → Atajos says): back to the thread on a new session of the open workspace.
export const useNewSessionShortcut = () => {
  const openNewSession = useOpenNewSession();
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const binding = bindingOfEvent(event);
      if (!binding || binding !== bindingFor(NEW_SESSION_ACTION_ID, NEW_SESSION_DEFAULT_BINDING)) return;
      event.preventDefault();
      openNewSession();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [openNewSession]);
};
