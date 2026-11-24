import { useEffect } from "react";
import { log } from "@/utils/log";
import { DRAFT_SAVE_MS } from "./composer-constants";
import { composerActions, useComposerStore } from "./composer-store";
import { revived, stashable, withoutObjectUrl } from "./use-stash";
import { readDraft, writeDraft } from "./utils/draft-db";

const save = (key: string) => {
  const { text, attachments } = composerActions();
  void writeDraft(key, text, attachments.filter(stashable).map(withoutObjectUrl)).catch((error: unknown) =>
    log("warn", "borrador", "no se pudo guardar el borrador", { error: error instanceof Error ? error.message : String(error) }),
  );
};

// Each chat keeps its own draft: what you were typing (with its pastes, quotes and images) survives a reload and stays
// in its chat when you move to another one. `draftKey` is the session, or the workspace's new chat.
export const useDraftPersistence = (draftKey: string | null) => {
  useEffect(() => {
    if (!draftKey) return;
    let isCurrent = true;
    void readDraft(draftKey)
      .then((draft) => {
        const { text, attachments, replaceDraft } = composerActions();
        if (isCurrent && draft && !text && !attachments.length) replaceDraft(draft.text, draft.attachments.map(revived));
      })
      .catch(() => {});

    let timer: number | undefined;
    const unsubscribe = useComposerStore.subscribe((state, previous) => {
      if (state.text === previous.text && state.attachments === previous.attachments) return;
      window.clearTimeout(timer);
      timer = window.setTimeout(() => save(draftKey), DRAFT_SAVE_MS);
    });
    const flush = () => {
      if (document.visibilityState !== "hidden") return;
      window.clearTimeout(timer);
      save(draftKey);
    };
    document.addEventListener("visibilitychange", flush);

    return () => {
      isCurrent = false;
      unsubscribe();
      document.removeEventListener("visibilitychange", flush);
      window.clearTimeout(timer);
      // leaving the chat: its draft stays with it, and the next chat starts from its own
      save(draftKey);
      composerActions().replaceDraft("", []);
    };
  }, [draftKey]);
};
