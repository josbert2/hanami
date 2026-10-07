import { useEffect, useRef } from "react";
import { bindingFor } from "@/components/side-panel/utils/binding-for";
import { bindingOfEvent } from "@/components/side-panel/utils/binding-of-event";
import { STASH_ACTION_ID, STASH_DEFAULT_BINDING } from "./composer-constants";

// Ctrl+S (or what Ajustes → Atajos says) anywhere but settings and dialogs: stash or bring back a draft.
export const useStashShortcut = (stashDraft: () => void) => {
  const latestStash = useRef(stashDraft);
  useEffect(() => {
    latestStash.current = stashDraft;
  });
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const binding = bindingOfEvent(event);
      if (!binding || binding !== bindingFor(STASH_ACTION_ID, STASH_DEFAULT_BINDING)) return;
      if (document.body.dataset.view === "settings" || (event.target instanceof Element && event.target.closest("dialog, .settings"))) return;
      event.preventDefault();
      latestStash.current();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);
};
