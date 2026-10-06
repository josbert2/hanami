import { useEffect, useRef } from "react";
import { STASH_SHORTCUT_KEY } from "./composer-constants";

// Ctrl+S (Cmd+S on a Mac) anywhere but settings and dialogs: stash or bring back a draft.
export const useStashShortcut = (stashDraft: () => void) => {
  const latestStash = useRef(stashDraft);
  useEffect(() => {
    latestStash.current = stashDraft;
  });
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey || event.key.toLowerCase() !== STASH_SHORTCUT_KEY) return;
      if (document.body.dataset.view === "settings" || (event.target instanceof Element && event.target.closest("dialog, .settings"))) return;
      event.preventDefault();
      latestStash.current();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);
};
